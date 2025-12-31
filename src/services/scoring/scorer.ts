import { logger } from '@/utils/logger';
import { cache } from '@/config/redis';
import { getRepository } from '@/config/database';
import { LeadScore as LeadScoreEntity } from '@/models/LeadScore';
import { DistressSignal } from '@/models/DistressSignal';
import {
  LeadScore,
  ScoreComponents,
  RecommendationType,
  CompanyInfo,
  CompanySector,
  CompanySizeCategory,
  SECTOR_MULTIPLIERS,
  SIZE_MULTIPLIERS,
  SIGNAL_WEIGHTS,
} from '@/types/leads';
import { SignalCategory, ClassificationResult } from '@/types/signals';
import { CACHE_TTL, CACHE_KEYS, SCORE_THRESHOLDS } from '@/utils/constants';

/**
 * Lead scoring service
 * Calculates lead scores based on distress signals
 */
export class LeadScorerService {
  private static instance: LeadScorerService;

  private constructor() {}

  static getInstance(): LeadScorerService {
    if (!LeadScorerService.instance) {
      LeadScorerService.instance = new LeadScorerService();
    }
    return LeadScorerService.instance;
  }

  /**
   * Calculate lead score from distress signals
   */
  calculateScore(
    signals: Array<{ category: SignalCategory; score: number }>,
    company: CompanyInfo
  ): LeadScore {
    logger.info(
      { companyName: company.name, signalCount: signals.length },
      'Calculating lead score'
    );

    // Calculate component scores
    const components = this.calculateComponents(signals);

    // Calculate base score (weighted average of components)
    let baseScore = this.calculateBaseScore(components);

    // Apply sector multiplier
    const sectorMultiplier = SECTOR_MULTIPLIERS[company.sector] || 1.0;

    // Apply size multiplier
    const sizeMultiplier = SIZE_MULTIPLIERS[company.sizeCategory] || 1.0;

    // Calculate final score
    const finalScore = Math.min(
      100,
      Math.round(baseScore * sectorMultiplier * sizeMultiplier)
    );

    // Determine recommendation
    const recommendation = this.getRecommendation(finalScore);

    const score: LeadScore = {
      totalScore: finalScore,
      components,
      sectorMultiplier,
      sizeMultiplier,
      recommendation,
    };

    logger.info(
      {
        companyName: company.name,
        totalScore: finalScore,
        recommendation,
      },
      'Lead score calculated'
    );

    return score;
  }

  /**
   * Calculate scores from classification result
   */
  calculateScoreFromClassification(
    classification: ClassificationResult,
    company: CompanyInfo
  ): LeadScore {
    const signals: Array<{ category: SignalCategory; score: number }> = [];

    // Convert distress scores to signals
    const scoreMap: Record<string, SignalCategory> = {
      manual_admin: SignalCategory.MANUAL_ADMIN,
      theft_fraud: SignalCategory.THEFT_FRAUD,
      reactive_maintenance: SignalCategory.REACTIVE_MAINTENANCE,
      legacy_tech: SignalCategory.LEGACY_TECH,
      regulatory_friction: SignalCategory.REGULATORY_FRICTION,
    };

    for (const [key, category] of Object.entries(scoreMap)) {
      const score = classification.distress_scores[key as keyof typeof classification.distress_scores];
      if (score > 0) {
        signals.push({ category, score });
      }
    }

    return this.calculateScore(signals, company);
  }

  /**
   * Calculate component scores
   */
  private calculateComponents(
    signals: Array<{ category: SignalCategory; score: number }>
  ): ScoreComponents {
    const components: ScoreComponents = {
      manualAdmin: 0,
      theftFraud: 0,
      reactiveMaintenance: 0,
      legacyTech: 0,
      regulatoryFriction: 0,
    };

    for (const signal of signals) {
      switch (signal.category) {
        case SignalCategory.MANUAL_ADMIN:
          components.manualAdmin = Math.max(components.manualAdmin, signal.score);
          break;
        case SignalCategory.THEFT_FRAUD:
          components.theftFraud = Math.max(components.theftFraud, signal.score);
          break;
        case SignalCategory.REACTIVE_MAINTENANCE:
          components.reactiveMaintenance = Math.max(
            components.reactiveMaintenance,
            signal.score
          );
          break;
        case SignalCategory.LEGACY_TECH:
          components.legacyTech = Math.max(components.legacyTech, signal.score);
          break;
        case SignalCategory.REGULATORY_FRICTION:
          components.regulatoryFriction = Math.max(
            components.regulatoryFriction,
            signal.score
          );
          break;
      }
    }

    return components;
  }

  /**
   * Calculate base score from components
   */
  private calculateBaseScore(components: ScoreComponents): number {
    // Weight each component by signal importance
    const weightedSum =
      components.manualAdmin * (SIGNAL_WEIGHTS[SignalCategory.MANUAL_ADMIN] / 100) +
      components.theftFraud * (SIGNAL_WEIGHTS[SignalCategory.THEFT_FRAUD] / 100) +
      components.reactiveMaintenance *
        (SIGNAL_WEIGHTS[SignalCategory.REACTIVE_MAINTENANCE] / 100) +
      components.legacyTech * (SIGNAL_WEIGHTS[SignalCategory.LEGACY_TECH] / 100) +
      components.regulatoryFriction *
        (SIGNAL_WEIGHTS[SignalCategory.REGULATORY_FRICTION] / 100);

    // Normalize to 0-100
    const totalWeight = Object.values(SIGNAL_WEIGHTS).reduce((a, b) => a + b, 0) / 100;
    return Math.min(100, weightedSum / totalWeight);
  }

  /**
   * Get recommendation based on score
   */
  private getRecommendation(score: number): RecommendationType {
    if (score >= SCORE_THRESHOLDS.HIGH_PRIORITY) {
      return RecommendationType.HIGH_PRIORITY;
    }
    if (score >= SCORE_THRESHOLDS.MEDIUM) {
      return RecommendationType.MEDIUM;
    }
    if (score >= SCORE_THRESHOLDS.LOW) {
      return RecommendationType.LOW;
    }
    return RecommendationType.DISQUALIFIED;
  }

  /**
   * Save score to database
   */
  async saveScore(companyId: string, score: LeadScore): Promise<LeadScoreEntity> {
    const repository = getRepository(LeadScoreEntity);

    // Calculate validity period (30 days)
    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + 30);

    const entity = repository.create({
      twentyCompanyId: companyId,
      totalScore: score.totalScore,
      scoreComponents: score.components,
      sectorMultiplier: score.sectorMultiplier,
      sizeMultiplier: score.sizeMultiplier,
      recommendation: score.recommendation,
      validUntil,
    });

    await repository.save(entity);

    // Cache the score
    const cacheKey = `${CACHE_KEYS.SCORE}${companyId}`;
    await cache.set(cacheKey, score, CACHE_TTL.LEAD_SCORE);

    logger.info({ companyId, score: score.totalScore }, 'Lead score saved');

    return entity;
  }

  /**
   * Get cached score or calculate new one
   */
  async getOrCalculateScore(
    companyId: string,
    signals: Array<{ category: SignalCategory; score: number }>,
    company: CompanyInfo
  ): Promise<LeadScore> {
    // Check cache first
    const cacheKey = `${CACHE_KEYS.SCORE}${companyId}`;
    const cached = await cache.get<LeadScore>(cacheKey);

    if (cached) {
      logger.info({ companyId }, 'Returning cached lead score');
      return cached;
    }

    // Calculate new score
    const score = this.calculateScore(signals, company);

    // Save and cache
    await this.saveScore(companyId, score);

    return score;
  }

  /**
   * Get latest score for a company from database
   */
  async getLatestScore(companyId: string): Promise<LeadScoreEntity | null> {
    const repository = getRepository(LeadScoreEntity);

    const score = await repository.findOne({
      where: { twentyCompanyId: companyId },
      order: { calculatedAt: 'DESC' },
    });

    return score;
  }

  /**
   * Get high priority leads
   */
  async getHighPriorityLeads(
    minScore: number = SCORE_THRESHOLDS.HIGH_PRIORITY,
    limit: number = 50
  ): Promise<LeadScoreEntity[]> {
    const repository = getRepository(LeadScoreEntity);

    const leads = await repository
      .createQueryBuilder('score')
      .where('score.total_score >= :minScore', { minScore })
      .andWhere('score.valid_until > :now', { now: new Date() })
      .orderBy('score.total_score', 'DESC')
      .take(limit)
      .getMany();

    return leads;
  }
}

export const leadScorerService = LeadScorerService.getInstance();
export default leadScorerService;
