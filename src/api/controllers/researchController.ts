import { Request, Response } from 'express';
import { getRepository } from '@/config/database';
import { CompanyResearch as CompanyResearchEntity } from '@/models/CompanyResearch';
import { researcherService } from '@/services/ai/researcher';
import { twentyCrmClient } from '@/services/crm/twentyClient';
import { logger } from '@/utils/logger';
import { NotFoundError } from '@/utils/errors';
import { GenerateResearchRequest } from '@/types/leads';

/**
 * Research controller
 * Handles company research generation API endpoints
 */
export class ResearchController {
  /**
   * Generate research for a company
   * POST /api/research/generate
   */
  async generateResearch(req: Request, res: Response): Promise<void> {
    const request = req.body as GenerateResearchRequest;

    logger.info(
      { companyId: request.companyId, companyName: request.companyName },
      'Generating research'
    );

    const research = await researcherService.generateResearch(request);

    // Save to database
    const researchRepo = getRepository(CompanyResearchEntity);
    const entity = researchRepo.create({
      twentyCompanyId: request.companyId,
      researchBrief: research.researchBrief,
      decisionMakers: research.decisionMakers,
      techStackDetected: research.techStackDetected,
      pitchAngle: research.pitchAngle,
      conversationStarters: research.conversationStarters,
      sources: research.sources,
      modelUsed: research.modelUsed,
      tokensUsed: research.tokensUsed,
    });

    await researchRepo.save(entity);

    res.json({
      success: true,
      data: {
        researchId: entity.id,
        brief: research.researchBrief,
        decisionMakers: research.decisionMakers,
        techStackDetected: research.techStackDetected,
        pitchAngle: research.pitchAngle,
        conversationStarters: research.conversationStarters,
        sources: research.sources,
        tokensUsed: research.tokensUsed,
      },
    });
  }

  /**
   * Get research by company ID
   * GET /api/research/:companyId
   */
  async getResearch(req: Request, res: Response): Promise<void> {
    const { companyId } = req.params;

    const researchRepo = getRepository(CompanyResearchEntity);
    const research = await researchRepo.findOne({
      where: { twentyCompanyId: companyId },
      order: { generatedAt: 'DESC' },
    });

    if (!research) {
      throw new NotFoundError('Research', companyId);
    }

    res.json({
      success: true,
      data: research,
    });
  }

  /**
   * Get research by ID
   * GET /api/research/by-id/:id
   */
  async getResearchById(req: Request, res: Response): Promise<void> {
    const { id } = req.params;

    const researchRepo = getRepository(CompanyResearchEntity);
    const research = await researchRepo.findOne({ where: { id } });

    if (!research) {
      throw new NotFoundError('Research', id);
    }

    res.json({
      success: true,
      data: research,
    });
  }

  /**
   * Refresh research for a company (bypass cache)
   * POST /api/research/:companyId/refresh
   */
  async refreshResearch(req: Request, res: Response): Promise<void> {
    const { companyId } = req.params;
    const { companyName, website, knownSignals } = req.body;

    logger.info({ companyId }, 'Refreshing research');

    const research = await researcherService.refreshResearch({
      companyId,
      companyName,
      website,
      knownSignals,
    });

    // Save to database
    const researchRepo = getRepository(CompanyResearchEntity);
    const entity = researchRepo.create({
      twentyCompanyId: companyId,
      researchBrief: research.researchBrief,
      decisionMakers: research.decisionMakers,
      techStackDetected: research.techStackDetected,
      pitchAngle: research.pitchAngle,
      conversationStarters: research.conversationStarters,
      sources: research.sources,
      modelUsed: research.modelUsed,
      tokensUsed: research.tokensUsed,
    });

    await researchRepo.save(entity);

    res.json({
      success: true,
      data: {
        researchId: entity.id,
        brief: research.researchBrief,
        decisionMakers: research.decisionMakers,
        techStackDetected: research.techStackDetected,
        pitchAngle: research.pitchAngle,
        conversationStarters: research.conversationStarters,
        sources: research.sources,
        tokensUsed: research.tokensUsed,
        refreshed: true,
      },
    });
  }

  /**
   * List all research
   * GET /api/research
   */
  async listResearch(req: Request, res: Response): Promise<void> {
    const { page = 1, limit = 20 } = req.query;

    const researchRepo = getRepository(CompanyResearchEntity);

    const [research, total] = await researchRepo.findAndCount({
      order: { generatedAt: 'DESC' },
      skip: (Number(page) - 1) * Number(limit),
      take: Number(limit),
    });

    res.json({
      success: true,
      data: research,
      meta: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  }

  /**
   * Add decision makers from research to CRM
   * POST /api/research/:companyId/decision-makers/sync
   */
  async syncDecisionMakers(req: Request, res: Response): Promise<void> {
    const { companyId } = req.params;

    // Get latest research
    const researchRepo = getRepository(CompanyResearchEntity);
    const research = await researchRepo.findOne({
      where: { twentyCompanyId: companyId },
      order: { generatedAt: 'DESC' },
    });

    if (!research || !research.decisionMakers) {
      throw new NotFoundError('Research with decision makers', companyId);
    }

    // Sync to CRM
    const people = await twentyCrmClient.addDecisionMakers(
      companyId,
      research.decisionMakers
    );

    res.json({
      success: true,
      data: {
        synced: people.length,
        people: people.map((p) => ({
          id: p.id,
          name: `${p.firstName} ${p.lastName}`,
          title: p.jobTitle,
        })),
      },
    });
  }
}

export const researchController = new ResearchController();
export default researchController;
