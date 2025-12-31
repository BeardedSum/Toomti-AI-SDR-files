import { Router } from 'express';
import { researchController } from '../controllers/researchController';
import { apiKeyAuth } from '@/middleware/auth';
import { validateRequest } from '@/middleware/validation';
import { asyncHandler } from '@/middleware/errorHandler';
import { aiRateLimiter } from '@/middleware/rateLimiter';
import { GenerateResearchRequestSchema } from '@/types/leads';

const router = Router();

// Apply API key auth to all routes
router.use(apiKeyAuth);

/**
 * POST /api/research/generate
 * Generate research for a company
 */
router.post(
  '/generate',
  aiRateLimiter,
  validateRequest(GenerateResearchRequestSchema),
  asyncHandler(researchController.generateResearch.bind(researchController))
);

/**
 * GET /api/research/by-id/:id
 * Get research by ID
 */
router.get(
  '/by-id/:id',
  asyncHandler(researchController.getResearchById.bind(researchController))
);

/**
 * POST /api/research/:companyId/refresh
 * Refresh research for a company (bypass cache)
 */
router.post(
  '/:companyId/refresh',
  aiRateLimiter,
  asyncHandler(researchController.refreshResearch.bind(researchController))
);

/**
 * POST /api/research/:companyId/decision-makers/sync
 * Sync decision makers to CRM
 */
router.post(
  '/:companyId/decision-makers/sync',
  asyncHandler(researchController.syncDecisionMakers.bind(researchController))
);

/**
 * GET /api/research/:companyId
 * Get research for a specific company
 */
router.get(
  '/:companyId',
  asyncHandler(researchController.getResearch.bind(researchController))
);

/**
 * GET /api/research
 * List all research
 */
router.get(
  '/',
  asyncHandler(researchController.listResearch.bind(researchController))
);

export default router;
