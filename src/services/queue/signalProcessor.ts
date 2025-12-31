import { Queue, Worker, Job } from 'bullmq';
import { getRedisClient } from '@/config/redis';
import { getRepository } from '@/config/database';
import { logger } from '@/utils/logger';
import { QUEUE_NAMES } from '@/utils/constants';
import { classifierService } from '../ai/classifier';
import { leadScorerService } from '../scoring/scorer';
import { twentyCrmClient } from '../crm/twentyClient';
import { DistressSignal } from '@/models/DistressSignal';
import { JobPostScrape } from '@/models/JobPostScrape';
import { SignalSourceType, ScrapedJobPost } from '@/types/signals';
import { CompanySector, CompanySizeCategory } from '@/types/leads';

/**
 * Signal processing job data
 */
interface SignalJobData {
  jobPost: ScrapedJobPost;
  priority?: number;
}

/**
 * Signal processor queue service
 * Processes scraped job posts through the AI pipeline
 */
export class SignalProcessorQueue {
  private static instance: SignalProcessorQueue;
  private queue: Queue<SignalJobData>;
  private worker: Worker<SignalJobData> | null = null;

  private constructor() {
    const connection = getRedisClient();

    this.queue = new Queue(QUEUE_NAMES.SIGNAL_PROCESSOR, {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 1000,
        },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    });
  }

  static getInstance(): SignalProcessorQueue {
    if (!SignalProcessorQueue.instance) {
      SignalProcessorQueue.instance = new SignalProcessorQueue();
    }
    return SignalProcessorQueue.instance;
  }

  /**
   * Add job post to processing queue
   */
  async addJobPost(jobPost: ScrapedJobPost, priority: number = 0): Promise<Job<SignalJobData>> {
    logger.info(
      { company: jobPost.company, title: jobPost.title },
      'Adding job post to processing queue'
    );

    const job = await this.queue.add(
      'process-signal',
      { jobPost, priority },
      { priority }
    );

    return job;
  }

  /**
   * Add multiple job posts to queue
   */
  async addBatch(jobPosts: ScrapedJobPost[]): Promise<void> {
    logger.info({ count: jobPosts.length }, 'Adding batch to processing queue');

    const jobs = jobPosts.map((jobPost, index) => ({
      name: 'process-signal',
      data: { jobPost, priority: index },
      opts: { priority: index },
    }));

    await this.queue.addBulk(jobs);
  }

  /**
   * Start the worker to process jobs
   */
  startWorker(): void {
    if (this.worker) {
      logger.warn('Worker already running');
      return;
    }

    const connection = getRedisClient();

    this.worker = new Worker<SignalJobData>(
      QUEUE_NAMES.SIGNAL_PROCESSOR,
      async (job) => {
        await this.processJob(job);
      },
      {
        connection,
        concurrency: 5,
        limiter: {
          max: 10,
          duration: 1000,
        },
      }
    );

    this.worker.on('completed', (job) => {
      logger.info({ jobId: job.id }, 'Signal processing completed');
    });

    this.worker.on('failed', (job, error) => {
      logger.error(
        { jobId: job?.id, error: error.message },
        'Signal processing failed'
      );
    });

    logger.info('Signal processor worker started');
  }

  /**
   * Stop the worker
   */
  async stopWorker(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
      logger.info('Signal processor worker stopped');
    }
  }

  /**
   * Process a single job
   */
  private async processJob(job: Job<SignalJobData>): Promise<void> {
    const { jobPost } = job.data;
    const jobPostRepo = getRepository(JobPostScrape);
    const signalRepo = getRepository(DistressSignal);

    logger.info(
      { jobId: job.id, company: jobPost.company },
      'Processing signal'
    );

    try {
      // Check if already processed
      const existing = await jobPostRepo.findOne({
        where: { sourceUrl: jobPost.sourceUrl },
      });

      if (existing?.processed) {
        logger.info({ url: jobPost.sourceUrl }, 'Job post already processed');
        return;
      }

      // Classify the job post
      const classification = await classifierService.classifyJobPost({
        title: jobPost.title,
        company: jobPost.company,
        description: jobPost.description,
        sourceUrl: jobPost.sourceUrl,
        source: jobPost.source,
      });

      // Save or update job post scrape
      const jobPostEntity = existing || jobPostRepo.create({
        source: jobPost.source,
        sourceUrl: jobPost.sourceUrl,
      });

      jobPostEntity.jobTitle = jobPost.title;
      jobPostEntity.companyName = jobPost.company;
      jobPostEntity.rawDescription = jobPost.description;
      jobPostEntity.isFleetRelated = classification.is_fleet_related;
      jobPostEntity.relevanceScore = classification.total_score;
      jobPostEntity.keywordsDetected = classification.evidence;
      jobPostEntity.processed = true;

      await jobPostRepo.save(jobPostEntity);

      // If fleet-related, create signal and score
      if (classification.is_fleet_related && classification.total_score > 0) {
        // Create distress signal
        const signal = signalRepo.create({
          signalType: SignalSourceType.JOB_POST,
          signalCategory: classification.primary_signal,
          sourceUrl: jobPost.sourceUrl,
          rawContent: jobPost.description,
          extractedEvidence: classification.evidence,
          signalScore: classification.total_score,
        });

        await signalRepo.save(signal);

        // Calculate lead score
        const companyInfo = {
          name: classification.company_name,
          sector: CompanySector.UNKNOWN,
          sizeCategory: CompanySizeCategory.UNKNOWN,
        };

        const signals = Object.entries(classification.distress_scores)
          .filter(([, score]) => score > 0)
          .map(([key, score]) => ({
            category: this.mapScoreKeyToCategory(key),
            score,
          }));

        const leadScore = leadScorerService.calculateScore(signals, companyInfo);

        // Sync to CRM if score is significant
        if (leadScore.totalScore >= 50) {
          try {
            const company = await twentyCrmClient.upsertCompanyWithScore(
              classification.company_name,
              leadScore,
              classification.primary_signal
            );

            // Update signal with company ID
            signal.twentyCompanyId = company.id;
            await signalRepo.save(signal);

            // Link job post to company
            jobPostEntity.companyMatchedId = company.id;
            await jobPostRepo.save(jobPostEntity);

            logger.info(
              {
                companyId: company.id,
                score: leadScore.totalScore,
              },
              'Lead synced to CRM'
            );
          } catch (error) {
            logger.warn(
              { company: classification.company_name },
              'Failed to sync to CRM, signal still saved'
            );
          }
        }
      }

      logger.info(
        {
          company: jobPost.company,
          isFleetRelated: classification.is_fleet_related,
          score: classification.total_score,
        },
        'Signal processing completed'
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ jobId: job.id, error: message }, 'Signal processing error');
      throw error;
    }
  }

  /**
   * Map score key to signal category
   */
  private mapScoreKeyToCategory(key: string): import('@/types/signals').SignalCategory {
    const { SignalCategory } = require('@/types/signals');
    const map: Record<string, import('@/types/signals').SignalCategory> = {
      manual_admin: SignalCategory.MANUAL_ADMIN,
      theft_fraud: SignalCategory.THEFT_FRAUD,
      reactive_maintenance: SignalCategory.REACTIVE_MAINTENANCE,
      legacy_tech: SignalCategory.LEGACY_TECH,
      regulatory_friction: SignalCategory.REGULATORY_FRICTION,
    };
    return map[key] || SignalCategory.MANUAL_ADMIN;
  }

  /**
   * Get queue stats
   */
  async getStats(): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  }> {
    const [waiting, active, completed, failed] = await Promise.all([
      this.queue.getWaitingCount(),
      this.queue.getActiveCount(),
      this.queue.getCompletedCount(),
      this.queue.getFailedCount(),
    ]);

    return { waiting, active, completed, failed };
  }
}

export const signalProcessorQueue = SignalProcessorQueue.getInstance();
export default signalProcessorQueue;
