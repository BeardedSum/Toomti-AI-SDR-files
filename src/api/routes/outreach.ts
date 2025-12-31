import { Router } from 'express';
import { outreachController } from '../controllers/outreachController';
import { apiKeyAuth } from '@/middleware/auth';
import { validateRequest } from '@/middleware/validation';
import { asyncHandler } from '@/middleware/errorHandler';
import { aiRateLimiter, outreachRateLimiter } from '@/middleware/rateLimiter';
import { GenerateOutreachRequestSchema } from '@/types/ai';

const router = Router();

// Apply API key auth to all routes
router.use(apiKeyAuth);

/**
 * POST /api/outreach/generate
 * Generate outreach message
 */
router.post(
  '/generate',
  aiRateLimiter,
  validateRequest(GenerateOutreachRequestSchema),
  asyncHandler(outreachController.generateOutreach.bind(outreachController))
);

/**
 * POST /api/outreach/schedule
 * Schedule outreach sequence
 */
router.post(
  '/schedule',
  outreachRateLimiter,
  asyncHandler(outreachController.scheduleSequence.bind(outreachController))
);

/**
 * GET /api/outreach/queue/stats
 * Get outreach queue statistics
 */
router.get(
  '/queue/stats',
  asyncHandler(outreachController.getQueueStats.bind(outreachController))
);

/**
 * GET /api/outreach/company/:companyId
 * Get outreach for a specific company
 */
router.get(
  '/company/:companyId',
  asyncHandler(outreachController.getCompanyOutreach.bind(outreachController))
);

/**
 * DELETE /api/outreach/company/:companyId/scheduled
 * Cancel scheduled outreach for a company
 */
router.delete(
  '/company/:companyId/scheduled',
  asyncHandler(outreachController.cancelScheduled.bind(outreachController))
);

/**
 * PATCH /api/outreach/:id/status
 * Update outreach status
 */
router.patch(
  '/:id/status',
  asyncHandler(outreachController.updateStatus.bind(outreachController))
);

/**
 * PATCH /api/outreach/:id/content
 * Update outreach content
 */
router.patch(
  '/:id/content',
  asyncHandler(outreachController.updateContent.bind(outreachController))
);

/**
 * GET /api/outreach/:id
 * Get outreach by ID
 */
router.get(
  '/:id',
  asyncHandler(outreachController.getOutreach.bind(outreachController))
);

/**
 * GET /api/outreach
 * List all outreach
 */
router.get(
  '/',
  asyncHandler(outreachController.listOutreach.bind(outreachController))
);

export default router;
