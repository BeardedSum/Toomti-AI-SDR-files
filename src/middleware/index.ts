// Re-export all middleware
export * from './auth';
export * from './errorHandler';
export * from './rateLimiter';
export * from './validation';

import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { apiRateLimiter } from './rateLimiter';
import { errorHandler, notFoundHandler, requestTimeout } from './errorHandler';
import { logger, logApiRequest } from '@/utils/logger';

/**
 * Apply common middleware to Express app
 */
export function applyMiddleware(app: Express): void {
  // Security middleware
  app.use(helmet());
  app.use(cors({
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
  }));

  // Request parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Request timeout
  app.use(requestTimeout(30000));

  // Request logging
  app.use((req, res, next) => {
    const startTime = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - startTime;
      logApiRequest(
        req.method,
        req.path,
        res.statusCode,
        duration,
        (req as { user?: { id: string } }).user?.id
      );
    });

    next();
  });

  // Rate limiting (applied to all routes)
  app.use(apiRateLimiter);
}

/**
 * Apply error handling middleware (call after routes)
 */
export function applyErrorHandlers(app: Express): void {
  app.use(notFoundHandler);
  app.use(errorHandler);
}

// Also export cors and helmet for direct use if needed
export { cors, helmet };
