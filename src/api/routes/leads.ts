import { Router } from 'express';
import { leadController } from '../controllers/leadController';
import { apiKeyAuth } from '@/middleware/auth';
import { validateRequest } from '@/middleware/validation';
import { asyncHandler } from '@/middleware/errorHandler';
import { ScoreLeadRequestSchema } from '@/types/leads';

const router = Router();

// Apply API key auth to all routes
router.use(apiKeyAuth);

/**
 * POST /api/leads/score
 * Score a lead based on signals
 */
router.post(
  '/score',
  validateRequest(ScoreLeadRequestSchema),
  asyncHandler(leadController.scoreLead.bind(leadController))
);

/**
 * GET /api/leads/high-priority
 * Get high priority leads
 */
router.get(
  '/high-priority',
  asyncHandler(leadController.getHighPriorityLeads.bind(leadController))
);

/**
 * GET /api/leads/:companyId/score
 * Get score for a specific company
 */
router.get(
  '/:companyId/score',
  asyncHandler(leadController.getScore.bind(leadController))
);

/**
 * POST /api/leads/:companyId/sync
 * Sync lead to CRM
 */
router.post(
  '/:companyId/sync',
  asyncHandler(leadController.syncToCrm.bind(leadController))
);

/**
 * POST /api/leads/:companyId/recalculate
 * Recalculate score for a lead
 */
router.post(
  '/:companyId/recalculate',
  asyncHandler(leadController.recalculateScore.bind(leadController))
);

/**
 * GET /api/leads
 * List all leads with scores
 */
router.get(
  '/',
  asyncHandler(leadController.listLeads.bind(leadController))
);

export default router;
