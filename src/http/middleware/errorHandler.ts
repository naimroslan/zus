import type { NextFunction, Request, Response } from 'express';
import { DomainError } from '../../domain/errors.js';
import { logger } from '../../config/logger.js';

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({
    error: { code: 'not_found', message: 'Route not found' },
  });
}

// Maps domain errors to their status/code; everything else is a logged 500.
// The 4-arg signature is how Express recognizes error-handling middleware.
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof DomainError) {
    res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details },
    });
    return;
  }

  logger.error({ err }, 'Unhandled error');
  res.status(500).json({
    error: { code: 'internal_error', message: 'An unexpected error occurred.' },
  });
}
