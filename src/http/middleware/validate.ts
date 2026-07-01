import type { NextFunction, Request, Response } from 'express';
import type { ZodTypeAny, z } from 'zod';
import { ValidationError } from '../../domain/errors.js';

// Validates body/params against zod schemas, replacing them with the parsed
// values. Forwards a ValidationError to the error handler on failure.
export function validate<
  B extends ZodTypeAny | undefined = undefined,
  P extends ZodTypeAny | undefined = undefined,
>(schemas: { body?: B; params?: P }) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
      if (schemas.params) {
        // req.params can't be reassigned in Express 5; mutate its fields instead.
        Object.assign(req.params, schemas.params.parse(req.params));
      }
      next();
    } catch (err) {
      next(toValidationError(err));
    }
  };
}

function toValidationError(err: unknown): unknown {
  if (err && typeof err === 'object' && 'flatten' in err) {
    const zerr = err as z.ZodError;
    return new ValidationError('Request validation failed.', zerr.flatten());
  }
  return err;
}
