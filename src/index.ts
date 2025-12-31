import 'dotenv/config';
import express from 'express';
import cron from 'node-cron';
import { config, validateConfig } from '@/config';
import { initializeDatabase, closeDatabase } from '@/config/database';
import { initializeRedis, closeRedis } from '@/config/redis';
import { applyMiddleware, applyErrorHandlers } from '@/middleware';
import apiRoutes from '@/api/routes';
import { startAllWorkers, stopAllWorkers } from '@/services/queue';
import { scrapeAllJobBoards } from '@/services/scrapers';
import { signalProcessorQueue } from '@/services/queue/signalProcessor';
import { logger } from '@/utils/logger';
import { FEATURE_FLAGS } from '@/utils/constants';

const app = express();

/**
 * Initialize application
 */
async function initialize(): Promise<void> {
  logger.info('Initializing Toomti AI SDR...');

  // Validate configuration
  validateConfig();

  // Initialize database
  await initializeDatabase();
  logger.info('Database initialized');

  // Initialize Redis
  await initializeRedis();
  logger.info('Redis initialized');

  // Apply middleware
  applyMiddleware(app);

  // Mount API routes
  app.use('/api', apiRoutes);

  // Apply error handlers (must be after routes)
  applyErrorHandlers(app);

  // Start queue workers
  startAllWorkers();
  logger.info('Queue workers started');

  // Set up cron jobs
  setupCronJobs();
  logger.info('Cron jobs configured');
}

/**
 * Set up scheduled tasks
 */
function setupCronJobs(): void {
  // Daily job scraping at 6 AM Nigeria time
  cron.schedule(
    '0 6 * * *',
    async () => {
      logger.info('Starting scheduled job scrape');
      try {
        const jobs = await scrapeAllJobBoards();
        if (jobs.length > 0) {
          await signalProcessorQueue.addBatch(jobs);
          logger.info({ count: jobs.length }, 'Scheduled scrape completed');
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        logger.error({ error: message }, 'Scheduled scrape failed');
      }
    },
    {
      timezone: 'Africa/Lagos',
    }
  );

  // Additional scrape at 2 PM Nigeria time
  cron.schedule(
    '0 14 * * *',
    async () => {
      logger.info('Starting afternoon job scrape');
      try {
        const jobs = await scrapeAllJobBoards();
        if (jobs.length > 0) {
          await signalProcessorQueue.addBatch(jobs);
          logger.info({ count: jobs.length }, 'Afternoon scrape completed');
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        logger.error({ error: message }, 'Afternoon scrape failed');
      }
    },
    {
      timezone: 'Africa/Lagos',
    }
  );

  logger.info('Cron jobs scheduled: Daily at 6 AM and 2 PM (Africa/Lagos)');
}

/**
 * Graceful shutdown handler
 */
async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutting down...');

  try {
    // Stop accepting new connections
    server.close();

    // Stop queue workers
    await stopAllWorkers();

    // Close database connection
    await closeDatabase();

    // Close Redis connection
    await closeRedis();

    logger.info('Shutdown complete');
    process.exit(0);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    logger.error({ error: message }, 'Shutdown error');
    process.exit(1);
  }
}

// Start server
let server: ReturnType<typeof app.listen>;

initialize()
  .then(() => {
    server = app.listen(config.port, () => {
      logger.info(
        {
          port: config.port,
          env: config.env,
          features: FEATURE_FLAGS,
        },
        `Toomti AI SDR server running on port ${config.port}`
      );
    });

    // Handle graceful shutdown
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Handle uncaught errors
    process.on('uncaughtException', (error) => {
      logger.error({ error: error.message, stack: error.stack }, 'Uncaught exception');
      shutdown('uncaughtException');
    });

    process.on('unhandledRejection', (reason) => {
      logger.error({ reason }, 'Unhandled rejection');
    });
  })
  .catch((error) => {
    logger.error({ error: error.message }, 'Failed to initialize application');
    process.exit(1);
  });

export default app;
