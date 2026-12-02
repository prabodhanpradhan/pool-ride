import type { FastifyError, FastifyInstance } from 'fastify';
import { AppError } from '../lib/errors.js';

/** Registers the shared error and 404 handlers. Every error uses the ErrorResponse shape from openapi/openapi.yaml. */
export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((error: FastifyError | AppError, request, reply) => {
    if (error instanceof AppError) {
      return reply.status(error.statusCode).send({
        error: { code: error.code, message: error.message, details: error.details },
      });
    }

    // Errors raised by Fastify itself (malformed JSON, unsupported media type, rate limits, ...) carry a 4xx statusCode.
    const statusCode = error.statusCode ?? 500;
    if (statusCode >= 500) {
      request.log.error({ err: error }, 'Unhandled error');
      return reply.status(500).send({
        error: { code: 'INTERNAL_ERROR', message: 'Internal server error' },
      });
    }

    const code = statusCode === 429 ? 'RATE_LIMITED' : 'REQUEST_ERROR';
    return reply.status(statusCode).send({
      error: { code, message: error.message },
    });
  });

  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({
      error: { code: 'NOT_FOUND', message: `Route ${request.method} ${request.url} not found` },
    });
  });
}
