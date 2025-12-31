import { Request, Response, NextFunction } from 'express';
import { logger } from '@/utils/logger';
import { AppError, isOperationalError, wrapError } from '@/utils/errors';
import { ErrorCode } from '@/types';

/**
 * Global error handling middleware
 */
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Wrap non-AppError errors
  const error = err instanceof AppError ? err : wrapError(err);

  // Log the error
  const logContext = {
    code: error.code,
    statusCode: error.statusCode,
    path: req.path,
    method: req.method,
    ip: req.ip,
    userId: (req as { user?: { id: string } }).user?.id,
  };

  if (isOperationalError(error)) {
    logger.warn(logContext, error.message);
  } else {
    logger.error({ ...logContext, stack: err.stack }, 'Unexpected error');
  }

  // Send response
  res.status(error.statusCode).json({
    success: false,
    error: {
      code: error.code,
      message: error.message,
      ...(error.details && { details: error.details }),
    },
  });
}

/**
 * 404 Not Found handler
 */
export function notFoundHandler(
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  logger.warn({ path: req.path, method: req.method }, 'Route not found');

  res.status(404).json({
    success: false,
    error: {
      code: ErrorCode.NOT_FOUND,
      message: `Route ${req.method} ${req.path} not found`,
    },
  });
}

/**
 * Async handler wrapper
 * Catches async errors and passes them to error middleware
 */
export function asyncHandler<T>(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<T>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Request timeout middleware
 */
export function requestTimeout(timeoutMs: number = 30000) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const timeout = setTimeout(() => {
      if (!res.headersSent) {
        logger.warn(
          { path: req.path, method: req.method },
          'Request timeout'
        );
        res.status(408).json({
          success: false,
          error: {
            code: 'REQUEST_TIMEOUT',
            message: 'Request timeout',
          },
        });
      }
    }, timeoutMs);

    res.on('finish', () => clearTimeout(timeout));
    res.on('close', () => clearTimeout(timeout));

    next();
  };
}

export default {
  errorHandler,
  notFoundHandler,
  asyncHandler,
  requestTimeout,
};
