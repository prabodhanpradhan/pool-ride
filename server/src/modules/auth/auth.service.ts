import { randomUUID } from 'node:crypto';
import type { Db, DbOrTx } from '../../db/index.js';
import { AccountSuspendedError, AppError, ConflictError, ForbiddenError, UnauthorizedError } from '../../lib/errors.js';
import { isUniqueViolation } from '../../lib/db-errors.js';
import { randomToken, sha256 } from '../../lib/crypto.js';
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from '../../lib/password.js';
import type { EmailSender } from '../../email/email-sender.js';
import { findUserById, findUserByEmail, insertUser, updateUser } from '../users/users.repository.js';
import { toUser, type User } from '../users/users.service.js';
import type { UserRow } from '../users/users.table.js';
import type { AccessTokenService } from './auth.jwt.js';
import {
  findRefreshTokenByHash,
  findUsablePasswordResetToken,
  insertPasswordResetToken,
  insertRefreshToken,
  invalidatePasswordResetTokens,
  markPasswordResetTokenUsed,
  revokeAllRefreshTokensForUser,
  revokeRefreshTokenFamily,
  revokeRefreshTokenIfActive,
} from './auth.repository.js';
import type { LoginInput, RegisterInput } from './auth.schema.js';

export type AuthResult = {
  user: User;
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
};

export type AuthServiceOptions = {
  db: Db;
  tokens: AccessTokenService;
  email: EmailSender;
  logger: { error: (obj: object, msg: string) => void };
  refreshTokenTtlDays: number;
  passwordResetTtlMinutes: number;
  publicWebUrl: string;
};

const INVALID_RESET_TOKEN = 'INVALID_RESET_TOKEN';

export class AuthService {
  constructor(private readonly options: AuthServiceOptions) {}

  private get db(): Db {
    return this.options.db;
  }

  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await findUserByEmail(this.db, input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await hashPassword(input.password);
    let user: UserRow;
    try {
      user = await insertUser(this.db, {
        email: input.email,
        passwordHash,
        fullName: input.fullName,
        phone: input.phone ?? null,
      });
    } catch (error) {
      // Two registrations with the same email at the same moment: the unique index decides the winner
      if (isUniqueViolation(error)) throw new ConflictError('An account with this email already exists');
      throw error;
    }

    return this.createSession(this.db, user);
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await findUserByEmail(this.db, input.email);
    // Verify against a dummy hash when the email is unknown, so timing does not reveal which emails exist
    const valid = await verifyPassword(input.password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);
    if (!user || !valid) {
      throw new UnauthorizedError('Email or password is incorrect');
    }
    // Checked after the password, so only someone who knows the password learns the account is suspended
    if (user.suspendedAt) {
      throw new AccountSuspendedError();
    }
    return this.createSession(this.db, user);
  }

  /** Rotates the refresh token. Reusing a token that was already rotated revokes the whole session. */
  async refresh(refreshToken: string): Promise<AuthResult> {
    const row = await findRefreshTokenByHash(this.db, sha256(refreshToken));
    if (!row) {
      throw new UnauthorizedError('Invalid refresh token');
    }
    if (row.revokedAt) {
      await revokeRefreshTokenFamily(this.db, row.familyId);
      throw new UnauthorizedError('Refresh token has been revoked. Please sign in again.');
    }
    if (row.expiresAt <= new Date()) {
      throw new UnauthorizedError('Your session has expired. Please sign in again.');
    }

    const user = await findUserById(this.db, row.userId);
    if (!user) {
      throw new UnauthorizedError('Invalid refresh token');
    }
    if (user.suspendedAt) {
      throw new AccountSuspendedError();
    }

    // Throwing inside the transaction would roll back the family revocation, so return a flag instead
    const result = await this.db.transaction(async (tx) => {
      const rotated = await revokeRefreshTokenIfActive(tx, row.id);
      if (!rotated) return null;
      return this.createSession(tx, user, row.familyId);
    });

    if (!result) {
      // Another request rotated this token first, so treat it as reuse and end the session
      await revokeRefreshTokenFamily(this.db, row.familyId);
      throw new UnauthorizedError('Refresh token has been revoked. Please sign in again.');
    }
    return result;
  }

  async logout(refreshToken: string): Promise<void> {
    const row = await findRefreshTokenByHash(this.db, sha256(refreshToken));
    if (row) {
      await revokeRefreshTokenFamily(this.db, row.familyId);
    }
  }

  /**
   * Emails a reset link if the account exists. The caller always gets the same response,
   * so this cannot be used to find out which emails are registered.
   */
  async forgotPassword(email: string): Promise<void> {
    const user = await findUserByEmail(this.db, email);
    if (!user) return;

    const token = randomToken();
    const expiresAt = new Date(Date.now() + this.options.passwordResetTtlMinutes * 60_000);

    await this.db.transaction(async (tx) => {
      await invalidatePasswordResetTokens(tx, user.id);
      await insertPasswordResetToken(tx, { userId: user.id, tokenHash: sha256(token), expiresAt });
    });

    const link = `${this.options.publicWebUrl}/reset-password?token=${encodeURIComponent(token)}`;
    try {
      await this.options.email.send({
        to: user.email,
        subject: 'Reset your PoolRide password',
        text: `Use this link to choose a new password. It expires in ${this.options.passwordResetTtlMinutes} minutes.\n\n${link}\n\nIf you did not ask for this, you can ignore this email.`,
      });
    } catch (error) {
      // Keep the response the same as for unknown emails. The failure is logged for the operator.
      this.options.logger.error({ err: error }, 'Failed to send password reset email');
    }
  }

  /** Sets a new password from a valid reset token and signs out every session. */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    const row = await findUsablePasswordResetToken(this.db, sha256(token), new Date());
    if (!row) {
      throw invalidResetToken();
    }

    const passwordHash = await hashPassword(newPassword);
    await this.db.transaction(async (tx) => {
      const claimed = await markPasswordResetTokenUsed(tx, row.id);
      if (!claimed) throw invalidResetToken();

      await updateUser(tx, row.userId, { passwordHash });
      await invalidatePasswordResetTokens(tx, row.userId);
      await revokeAllRefreshTokensForUser(tx, row.userId);
    });
  }

  /** Changes the password while signed in. Other sessions are signed out and a new token pair is issued. */
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<AuthResult> {
    const user = await findUserById(this.db, userId);
    if (!user) throw new UnauthorizedError();

    const valid = await verifyPassword(currentPassword, user.passwordHash);
    if (!valid) {
      throw new ForbiddenError('Your current password is incorrect');
    }

    const passwordHash = await hashPassword(newPassword);
    return this.db.transaction(async (tx) => {
      await updateUser(tx, userId, { passwordHash });
      await revokeAllRefreshTokensForUser(tx, userId);
      return this.createSession(tx, user);
    });
  }

  private async createSession(db: DbOrTx, user: UserRow, familyId: string = randomUUID()): Promise<AuthResult> {
    const refreshToken = randomToken();
    const expiresAt = new Date(Date.now() + this.options.refreshTokenTtlDays * 24 * 60 * 60_000);
    await insertRefreshToken(db, { userId: user.id, familyId, tokenHash: sha256(refreshToken), expiresAt });

    const access = await this.options.tokens.issue(user.id);
    return {
      user: toUser(user),
      accessToken: access.token,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: access.expiresIn,
    };
  }
}

function invalidResetToken(): AppError {
  return new AppError(400, INVALID_RESET_TOKEN, 'This reset link is invalid or has expired. Request a new one.');
}
