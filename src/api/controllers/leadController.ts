import { Request, Response } from 'express';
import { getRepository } from '@/config/database';
import { LeadScore as LeadScoreEntity } from '@/models/LeadScore';
import { DistressSignal } from '@/models/DistressSignal';
import { leadScorerService } from '@/services/scoring/scorer';
import { twentyCrmClient } from '@/services/crm/twentyClient';
import { logger } from '@/utils/logger';
import { NotFoundError } from '@/utils/errors';
import { ScoreLeadRequest, CompanySector, CompanySizeCategory } from '@/types/leads';
import { SignalCategory } from '@/types/signals';

/**
 * Lead controller
 * Handles lead scoring API endpoints
 */
export class LeadController {
  /**
   * Score a lead
   * POST /api/leads/score
   */
  async scoreLead(req: Request, res: Response): Promise<void> {
    const { companyId, includeSignals = false } = req.body as ScoreLeadRequest;

    logger.info({ companyId }, 'Scoring lead');

    // Get signals for the company
    const signalRepo = getRepository(DistressSignal);
    const signals = await signalRepo.find({
      where: { twentyCompanyId: companyId },
    });

    // Convert to score input format
    const signalInput = signals.map((s) => ({
      category: s.signalCategory as SignalCategory,
      score: s.signalScore || 0,
    }));

    // Get company info (could be enriched from CRM)
    const companyInfo = {
      id: companyId,
      name: 'Unknown', // Would be fetched from CRM
      sector: CompanySector.UNKNOWN,
      sizeCategory: CompanySizeCategory.UNKNOWN,
    };

    // Calculate score
    const score = leadScorerService.calculateScore(signalInput, companyInfo);

    // Save score
    const scoreEntity = await leadScorerService.saveScore(companyId, score);

    res.json({
      success: true,
      data: {
        ...score,
        scoreId: scoreEntity.id,
        ...(includeSignals && { signals }),
      },
    });
  }

  /**
   * Get lead score by company ID
   * GET /api/leads/:companyId/score
   */
  async getScore(req: Request, res: Response): Promise<void> {
    const { companyId } = req.params;

    const score = await leadScorerService.getLatestScore(companyId);

    if (!score) {
      throw new NotFoundError('Score', companyId);
    }

    res.json({
      success: true,
      data: {
        id: score.id,
        totalScore: score.totalScore,
        components: score.scoreComponents,
        sectorMultiplier: score.sectorMultiplier,
        sizeMultiplier: score.sizeMultiplier,
        recommendation: score.recommendation,
        calculatedAt: score.calculatedAt,
        validUntil: score.validUntil,
      },
    });
  }

  /**
   * Get high priority leads
   * GET /api/leads/high-priority
   */
  async getHighPriorityLeads(req: Request, res: Response): Promise<void> {
    const { minScore = 70, limit = 50 } = req.query;

    const leads = await leadScorerService.getHighPriorityLeads(
      Number(minScore),
      Number(limit)
    );

    res.json({
      success: true,
      data: leads.map((lead) => ({
        id: lead.id,
        companyId: lead.twentyCompanyId,
        totalScore: lead.totalScore,
        components: lead.scoreComponents,
        recommendation: lead.recommendation,
        calculatedAt: lead.calculatedAt,
      })),
      meta: {
        total: leads.length,
        minScore: Number(minScore),
      },
    });
  }

  /**
   * List all leads with scores
   * GET /api/leads
   */
  async listLeads(req: Request, res: Response): Promise<void> {
    const {
      page = 1,
      limit = 20,
      minScore,
      recommendation,
      sortBy = 'totalScore',
      sortOrder = 'DESC',
    } = req.query;

    const scoreRepo = getRepository(LeadScoreEntity);
    const queryBuilder = scoreRepo.createQueryBuilder('score');

    if (minScore) {
      queryBuilder.andWhere('score.total_score >= :minScore', {
        minScore: Number(minScore),
      });
    }

    if (recommendation) {
      queryBuilder.andWhere('score.recommendation = :recommendation', {
        recommendation,
      });
    }

    // Only get valid scores
    queryBuilder.andWhere('score.valid_until > :now', { now: new Date() });

    const total = await queryBuilder.getCount();

    const sortColumn =
      sortBy === 'totalScore' ? 'score.total_score' : 'score.calculated_at';
    queryBuilder.orderBy(sortColumn, sortOrder as 'ASC' | 'DESC');

    const scores = await queryBuilder
      .skip((Number(page) - 1) * Number(limit))
      .take(Number(limit))
      .getMany();

    res.json({
      success: true,
      data: scores,
      meta: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  }

  /**
   * Sync lead to CRM
   * POST /api/leads/:companyId/sync
   */
  async syncToCrm(req: Request, res: Response): Promise<void> {
    const { companyId } = req.params;
    const { companyName, website, primaryPain } = req.body;

    // Get latest score
    const score = await leadScorerService.getLatestScore(companyId);

    if (!score) {
      throw new NotFoundError('Score', companyId);
    }

    // Sync to CRM
    const company = await twentyCrmClient.upsertCompanyWithScore(
      companyName,
      {
        totalScore: score.totalScore,
        components: score.scoreComponents,
        sectorMultiplier: Number(score.sectorMultiplier),
        sizeMultiplier: Number(score.sizeMultiplier),
        recommendation: score.recommendation as import('@/types/leads').RecommendationType,
      },
      primaryPain,
      { website }
    );

    res.json({
      success: true,
      data: {
        crmCompanyId: company.id,
        name: company.name,
        synced: true,
      },
    });
  }

  /**
   * Recalculate score for a lead
   * POST /api/leads/:companyId/recalculate
   */
  async recalculateScore(req: Request, res: Response): Promise<void> {
    const { companyId } = req.params;
    const { sector, sizeCategory } = req.body;

    // Get signals for the company
    const signalRepo = getRepository(DistressSignal);
    const signals = await signalRepo.find({
      where: { twentyCompanyId: companyId },
    });

    if (signals.length === 0) {
      res.json({
        success: true,
        data: {
          message: 'No signals found for company',
          totalScore: 0,
          recommendation: 'DISQUALIFIED',
        },
      });
      return;
    }

    // Convert to score input format
    const signalInput = signals.map((s) => ({
      category: s.signalCategory as SignalCategory,
      score: s.signalScore || 0,
    }));

    const companyInfo = {
      id: companyId,
      name: 'Unknown',
      sector: sector || CompanySector.UNKNOWN,
      sizeCategory: sizeCategory || CompanySizeCategory.UNKNOWN,
    };

    const score = leadScorerService.calculateScore(signalInput, companyInfo);
    const scoreEntity = await leadScorerService.saveScore(companyId, score);

    res.json({
      success: true,
      data: {
        ...score,
        scoreId: scoreEntity.id,
      },
    });
  }
}

export const leadController = new LeadController();
export default leadController;
