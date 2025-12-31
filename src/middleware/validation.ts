import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { ValidationError } from '@/utils/errors';
import { logger } from '@/utils/logger';

/**
 * Request validation middleware factory
 * Validates request body against a Zod schema
 */
export function validateRequest<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const validated = schema.parse(req.body);
      req.body = validated;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.errors.map((err) => ({
          field: err.path.join('.'),
          issue: err.message,
        }));

        logger.warn(
          { path: req.path, errors: details },
          'Request validation failed'
        );

        throw new ValidationError('Request validation failed', details);
      }
      throw error;
    }
  };
}

/**
 * Query parameter validation middleware factory
 */
export function validateQuery<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const validated = schema.parse(req.query);
      req.query = validated as typeof req.query;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.errors.map((err) => ({
          field: err.path.join('.'),
          issue: err.message,
        }));

        logger.warn(
          { path: req.path, errors: details },
          'Query validation failed'
        );

        throw new ValidationError('Query parameter validation failed', details);
      }
      throw error;
    }
  };
}

/**
 * Path parameter validation middleware factory
 */
export function validateParams<T>(schema: ZodSchema<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const validated = schema.parse(req.params);
      req.params = validated as typeof req.params;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.errors.map((err) => ({
          field: err.path.join('.'),
          issue: err.message,
        }));

        logger.warn(
          { path: req.path, errors: details },
          'Path parameter validation failed'
        );

        throw new ValidationError('Path parameter validation failed', details);
      }
      throw error;
    }
  };
}

/**
 * Combined validation middleware
 * Validates body, query, and params in one middleware
 */
export function validateAll<B, Q, P>(schemas: {
  body?: ZodSchema<B>;
  query?: ZodSchema<Q>;
  params?: ZodSchema<P>;
}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const errors: Array<{ field: string; issue: string }> = [];

    try {
      if (schemas.body) {
        req.body = schemas.body.parse(req.body);
      }
    } catch (error) {
      if (error instanceof ZodError) {
        errors.push(
          ...error.errors.map((err) => ({
            field: `body.${err.path.join('.')}`,
            issue: err.message,
          }))
        );
      }
    }

    try {
      if (schemas.query) {
        req.query = schemas.query.parse(req.query) as typeof req.query;
      }
    } catch (error) {
      if (error instanceof ZodError) {
        errors.push(
          ...error.errors.map((err) => ({
            field: `query.${err.path.join('.')}`,
            issue: err.message,
          }))
        );
      }
    }

    try {
      if (schemas.params) {
        req.params = schemas.params.parse(req.params) as typeof req.params;
      }
    } catch (error) {
      if (error instanceof ZodError) {
        errors.push(
          ...error.errors.map((err) => ({
            field: `params.${err.path.join('.')}`,
            issue: err.message,
          }))
        );
      }
    }

    if (errors.length > 0) {
      logger.warn({ path: req.path, errors }, 'Request validation failed');
      throw new ValidationError('Validation failed', errors);
    }

    next();
  };
}

export default {
  validateRequest,
  validateQuery,
  validateParams,
  validateAll,
};
