import { Request, Response, NextFunction } from 'express';
import { cache } from '@/config/redis';
import { RateLimitError } from '@/utils/errors';
import { logger } from '@/utils/logger';
import { RATE_LIMITS, CACHE_KEYS } from '@/utils/constants';

/**
 * Rate limit configuration
 */
interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  message?: string;
}

/**
 * Create rate limiter middleware
 */
export function createRateLimiter(config: RateLimitConfig) {
  const { windowMs, maxRequests, keyPrefix, message } = config;
  const windowSeconds = Math.ceil(windowMs / 1000);

  return async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    // Generate key based on IP or user
    const identifier =
      (req as { user?: { id: string } }).user?.id || req.ip || 'unknown';
    const key = `${CACHE_KEYS.RATE_LIMIT}${keyPrefix}:${identifier}`;

    try {
      const current = await cache.increment(key, windowSeconds);

      // Set headers
      res.setHeader('X-RateLimit-Limit', maxRequests);
      res.setHeader('X-RateLimit-Remaining', Math.max(0, maxRequests - current));
      res.setHeader('X-RateLimit-Reset', Date.now() + windowMs);

      if (current > maxRequests) {
        const ttl = await cache.ttl(key);
        logger.warn(
          { identifier, current, max: maxRequests },
          'Rate limit exceeded'
        );

        throw new RateLimitError(
          message || 'Too many requests, please try again later',
          ttl
        );
      }

      next();
    } catch (error) {
      if (error instanceof RateLimitError) {
        throw error;
      }
      // If Redis fails, allow the request (fail open)
      logger.warn({ error }, 'Rate limiter Redis error, allowing request');
      next();
    }
  };
}

/**
 * API rate limiter (general endpoints)
 */
export const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: RATE_LIMITS.API_REQUESTS_PER_MINUTE,
  keyPrefix: 'api',
  message: 'Too many API requests, please slow down',
});

/**
 * AI rate limiter (AI endpoints)
 */
export const aiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000, // 1 minute
  maxRequests: RATE_LIMITS.AI_REQUESTS_PER_MINUTE,
  keyPrefix: 'ai',
  message: 'AI request limit reached, please wait',
});

/**
 * Scraper rate limiter
 */
export const scraperRateLimiter = createRateLimiter({
  windowMs: 1000, // 1 second
  maxRequests: RATE_LIMITS.SCRAPE_REQUESTS_PER_SECOND,
  keyPrefix: 'scrape',
  message: 'Scraping too fast, please slow down',
});

/**
 * Outreach rate limiter (daily limit)
 */
export const outreachRateLimiter = createRateLimiter({
  windowMs: 24 * 60 * 60 * 1000, // 24 hours
  maxRequests: RATE_LIMITS.OUTREACH_PER_DAY,
  keyPrefix: 'outreach',
  message: 'Daily outreach limit reached',
});

/**
 * Strict rate limiter for sensitive endpoints
 */
export const strictRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 10,
  keyPrefix: 'strict',
  message: 'Too many attempts, please wait 15 minutes',
});

/**
 * Per-company rate limiter for outreach
 */
export function companyOutreachLimiter(companyId: string) {
  return createRateLimiter({
    windowMs: 7 * 24 * 60 * 60 * 1000, // 1 week
    maxRequests: 3, // Max 3 per week per company
    keyPrefix: `company:${companyId}`,
    message: 'Weekly outreach limit for this company reached',
  });
}

export default {
  createRateLimiter,
  apiRateLimiter,
  aiRateLimiter,
  scraperRateLimiter,
  outreachRateLimiter,
  strictRateLimiter,
  companyOutreachLimiter,
};
