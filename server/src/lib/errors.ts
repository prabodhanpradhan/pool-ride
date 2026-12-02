/**
 * Base error for expected, client-facing failures.
 * Thrown from services and mapped to the ErrorResponse shape in the error handler.
 */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(404, 'NOT_FOUND', message);
    this.name = 'NotFoundError';
  }
}

export class ValidationError extends AppError {
  constructor(message = 'Request validation failed', details?: unknown) {
    super(400, 'VALIDATION_ERROR', message, details);
    this.name = 'ValidationError';
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(401, 'UNAUTHORIZED', message);
    this.name = 'UnauthorizedError';
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action') {
    super(403, 'FORBIDDEN', message);
    this.name = 'ForbiddenError';
  }
}

/** Valid credentials or token, but an admin has suspended the account. */
export class AccountSuspendedError extends AppError {
  constructor(message = 'This account has been suspended. Contact support to restore access.') {
    super(403, 'ACCOUNT_SUSPENDED', message);
    this.name = 'AccountSuspendedError';
  }
}

export class ConflictError extends AppError {
  constructor(message = 'The request conflicts with the current state') {
    super(409, 'CONFLICT', message);
    this.name = 'ConflictError';
  }
}

/** An upstream dependency (such as the place data provider) failed or timed out. */
export class ServiceUnavailableError extends AppError {
  constructor(message = 'A required service is temporarily unavailable') {
    super(503, 'SERVICE_UNAVAILABLE', message);
    this.name = 'ServiceUnavailableError';
  }
}
