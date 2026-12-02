import type { Db } from '../../db/index.js';
import { NotFoundError } from '../../lib/errors.js';
import { findUserById, updateUser } from './users.repository.js';
import type { UserRow } from './users.table.js';

/** The user as the signed-in owner sees it. Never includes the password hash. */
export type User = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  bio: string | null;
  role: 'user' | 'admin';
  createdAt: string;
};

/** The user as other people see it. No email or phone. */
export type PublicUser = {
  id: string;
  fullName: string;
  bio: string | null;
  memberSince: string;
};

export function toUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    phone: row.phone,
    bio: row.bio,
    role: row.role,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toPublicUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    fullName: row.fullName,
    bio: row.bio,
    memberSince: row.createdAt.toISOString(),
  };
}

export type UpdateProfileInput = {
  fullName?: string;
  phone?: string | null;
  bio?: string | null;
};

export class UsersService {
  constructor(private readonly db: Db) {}

  async getMe(userId: string): Promise<User> {
    const row = await findUserById(this.db, userId);
    if (!row) throw new NotFoundError('User not found');
    return toUser(row);
  }

  async updateMe(userId: string, input: UpdateProfileInput): Promise<User> {
    const row = await updateUser(this.db, userId, input);
    if (!row) throw new NotFoundError('User not found');
    return toUser(row);
  }

  async getPublicProfile(userId: string): Promise<PublicUser> {
    const row = await findUserById(this.db, userId);
    if (!row) throw new NotFoundError('User not found');
    return toPublicUser(row);
  }
}
