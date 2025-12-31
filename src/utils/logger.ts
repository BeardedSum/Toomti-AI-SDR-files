import pino from 'pino';

const isDevelopment = process.env.NODE_ENV === 'development';

/**
 * Structured logger using Pino
 * Outputs pretty logs in development, JSON in production
 */
export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: isDevelopment
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      }
    : undefined,
  base: {
    service: 'toomti-ai-sdr',
    env: process.env.NODE_ENV,
  },
  redact: {
    paths: ['req.headers.authorization', 'req.headers["x-api-key"]', '*.password', '*.apiKey'],
    censor: '[REDACTED]',
  },
});

/**
 * Create a child logger with additional context
 */
export function createChildLogger(context: Record<string, unknown>) {
  return logger.child(context);
}

/**
 * Log AI request metrics
 */
export function logAIRequest(
  taskType: string,
  model: string,
  metrics: {
    inputTokens: number;
    outputTokens: number;
    latencyMs: number;
    success: boolean;
    error?: string;
  }
) {
  const logData = {
    taskType,
    model,
    ...metrics,
  };

  if (metrics.success) {
    logger.info(logData, 'AI request completed');
  } else {
    logger.error(logData, 'AI request failed');
  }
}

/**
 * Log scraper activity
 */
export function logScraperActivity(
  source: string,
  action: string,
  data: Record<string, unknown> = {}
) {
  logger.info({ source, action, ...data }, `Scraper: ${action}`);
}

/**
 * Log API request
 */
export function logApiRequest(
  method: string,
  path: string,
  statusCode: number,
  durationMs: number,
  userId?: string
) {
  logger.info(
    {
      method,
      path,
      statusCode,
      durationMs,
      userId,
    },
    `${method} ${path} ${statusCode}`
  );
}

export default logger;
