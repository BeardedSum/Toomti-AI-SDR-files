import { Router } from 'express';
import { signalController } from '../controllers/signalController';
import { apiKeyAuth } from '@/middleware/auth';
import { validateRequest } from '@/middleware/validation';
import { asyncHandler } from '@/middleware/errorHandler';
import { aiRateLimiter } from '@/middleware/rateLimiter';
import { ProcessSignalRequestSchema } from '@/types/signals';

const router = Router();

// Apply API key auth to all routes
router.use(apiKeyAuth);

/**
 * POST /api/signals/process
 * Process a new signal (classify and store)
 */
router.post(
  '/process',
  aiRateLimiter,
  validateRequest(ProcessSignalRequestSchema),
  asyncHandler(signalController.processSignal.bind(signalController))
);

/**
 * POST /api/signals/queue
 * Queue job posts for batch processing
 */
router.post(
  '/queue',
  asyncHandler(signalController.queueForProcessing.bind(signalController))
);

/**
 * GET /api/signals/queue/stats
 * Get queue statistics
 */
router.get(
  '/queue/stats',
  asyncHandler(signalController.getQueueStats.bind(signalController))
);

/**
 * GET /api/signals/scrapes
 * Get recent job post scrapes
 */
router.get(
  '/scrapes',
  asyncHandler(signalController.getRecentScrapes.bind(signalController))
);

/**
 * GET /api/signals/company/:companyId
 * Get signals for a specific company
 */
router.get(
  '/company/:companyId',
  asyncHandler(signalController.getCompanySignals.bind(signalController))
);

/**
 * GET /api/signals/:id
 * Get signal by ID
 */
router.get(
  '/:id',
  asyncHandler(signalController.getSignal.bind(signalController))
);

/**
 * GET /api/signals
 * List all signals with filters
 */
router.get(
  '/',
  asyncHandler(signalController.listSignals.bind(signalController))
);

export default router;
