import { Request, Response } from 'express';
import { getRepository } from '@/config/database';
import { DistressSignal } from '@/models/DistressSignal';
import { JobPostScrape } from '@/models/JobPostScrape';
import { classifierService } from '@/services/ai/classifier';
import { signalProcessorQueue } from '@/services/queue/signalProcessor';
import { logger } from '@/utils/logger';
import { NotFoundError } from '@/utils/errors';
import { ProcessSignalRequest, SignalSourceType } from '@/types/signals';

/**
 * Signal controller
 * Handles signal processing API endpoints
 */
export class SignalController {
  /**
   * Process a new signal
   * POST /api/signals/process
   */
  async processSignal(req: Request, res: Response): Promise<void> {
    const { sourceType, sourceUrl, rawContent } = req.body as ProcessSignalRequest;

    logger.info({ sourceType, sourceUrl }, 'Processing new signal');

    // Classify the content
    const classification = await classifierService.classifyJobPost({
      title: 'Extracted from ' + sourceType,
      company: 'Unknown',
      description: rawContent,
      sourceUrl,
      source: 'JOBBERMAN' as const, // Default, will be determined by actual scraper
    });

    // Store the signal
    const signalRepo = getRepository(DistressSignal);
    const signal = signalRepo.create({
      signalType: sourceType as SignalSourceType,
      signalCategory: classification.primary_signal,
      sourceUrl,
      rawContent,
      extractedEvidence: classification.evidence,
      signalScore: classification.total_score,
      processed: true,
    });

    await signalRepo.save(signal);

    res.json({
      success: true,
      data: {
        signalId: signal.id,
        companyName: classification.company_name,
        distressScore: classification.total_score,
        primaryCategory: classification.primary_signal,
        evidence: classification.evidence,
        isFleetRelated: classification.is_fleet_related,
      },
    });
  }

  /**
   * Get signal by ID
   * GET /api/signals/:id
   */
  async getSignal(req: Request, res: Response): Promise<void> {
    const { id } = req.params;

    const signalRepo = getRepository(DistressSignal);
    const signal = await signalRepo.findOne({ where: { id } });

    if (!signal) {
      throw new NotFoundError('Signal', id);
    }

    res.json({
      success: true,
      data: signal,
    });
  }

  /**
   * List signals with filters
   * GET /api/signals
   */
  async listSignals(req: Request, res: Response): Promise<void> {
    const { page = 1, limit = 20, category, minScore, processed } = req.query;

    const signalRepo = getRepository(DistressSignal);
    const queryBuilder = signalRepo.createQueryBuilder('signal');

    if (category) {
      queryBuilder.andWhere('signal.signal_category = :category', { category });
    }

    if (minScore) {
      queryBuilder.andWhere('signal.signal_score >= :minScore', {
        minScore: Number(minScore),
      });
    }

    if (processed !== undefined) {
      queryBuilder.andWhere('signal.processed = :processed', {
        processed: processed === 'true',
      });
    }

    const total = await queryBuilder.getCount();

    const signals = await queryBuilder
      .orderBy('signal.detected_at', 'DESC')
      .skip((Number(page) - 1) * Number(limit))
      .take(Number(limit))
      .getMany();

    res.json({
      success: true,
      data: signals,
      meta: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  }

  /**
   * Get signals for a company
   * GET /api/signals/company/:companyId
   */
  async getCompanySignals(req: Request, res: Response): Promise<void> {
    const { companyId } = req.params;

    const signalRepo = getRepository(DistressSignal);
    const signals = await signalRepo.find({
      where: { twentyCompanyId: companyId },
      order: { detectedAt: 'DESC' },
    });

    res.json({
      success: true,
      data: signals,
    });
  }

  /**
   * Queue job posts for processing
   * POST /api/signals/queue
   */
  async queueForProcessing(req: Request, res: Response): Promise<void> {
    const { jobPosts } = req.body;

    if (!Array.isArray(jobPosts) || jobPosts.length === 0) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'jobPosts array required',
        },
      });
      return;
    }

    await signalProcessorQueue.addBatch(jobPosts);

    res.json({
      success: true,
      data: {
        queued: jobPosts.length,
        message: 'Job posts queued for processing',
      },
    });
  }

  /**
   * Get queue stats
   * GET /api/signals/queue/stats
   */
  async getQueueStats(req: Request, res: Response): Promise<void> {
    const stats = await signalProcessorQueue.getStats();

    res.json({
      success: true,
      data: stats,
    });
  }

  /**
   * Get recent job post scrapes
   * GET /api/signals/scrapes
   */
  async getRecentScrapes(req: Request, res: Response): Promise<void> {
    const { limit = 50, fleetOnly = 'true' } = req.query;

    const scrapeRepo = getRepository(JobPostScrape);
    const queryBuilder = scrapeRepo.createQueryBuilder('scrape');

    if (fleetOnly === 'true') {
      queryBuilder.andWhere('scrape.is_fleet_related = :fleet', { fleet: true });
    }

    const scrapes = await queryBuilder
      .orderBy('scrape.scraped_at', 'DESC')
      .take(Number(limit))
      .getMany();

    res.json({
      success: true,
      data: scrapes,
    });
  }
}

export const signalController = new SignalController();
export default signalController;
