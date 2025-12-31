import { Queue, Worker, Job } from 'bullmq';
import { getRedisClient } from '@/config/redis';
import { getRepository } from '@/config/database';
import { logger } from '@/utils/logger';
import { QUEUE_NAMES, OUTREACH_TIMING, FEATURE_FLAGS } from '@/utils/constants';
import { outreachGeneratorService, OutreachInput } from '../ai/outreachGen';
import { researcherService } from '../ai/researcher';
import { OutreachSequence } from '@/models/OutreachSequence';
import { CompanyResearch } from '@/models/CompanyResearch';
import { OutreachChannel, OutreachStatus } from '@/types/ai';
import { getNextBusinessHour, isBusinessHours } from '@/utils';

/**
 * Outreach job data
 */
interface OutreachJobData {
  companyId: string;
  companyName: string;
  channel: OutreachChannel;
  contactName: string;
  contactTitle: string;
  primarySignal: string;
  step: number;
  researchId?: string;
}

/**
 * Outreach scheduler queue service
 * Schedules and sends outreach messages
 */
export class OutreachSchedulerQueue {
  private static instance: OutreachSchedulerQueue;
  private queue: Queue<OutreachJobData>;
  private worker: Worker<OutreachJobData> | null = null;

  private constructor() {
    const connection = getRedisClient();

    this.queue = new Queue(QUEUE_NAMES.OUTREACH_SCHEDULER, {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: 100,
        removeOnFail: 500,
      },
    });
  }

  static getInstance(): OutreachSchedulerQueue {
    if (!OutreachSchedulerQueue.instance) {
      OutreachSchedulerQueue.instance = new OutreachSchedulerQueue();
    }
    return OutreachSchedulerQueue.instance;
  }

  /**
   * Schedule outreach for a company
   */
  async scheduleOutreach(data: OutreachJobData): Promise<Job<OutreachJobData>> {
    logger.info(
      { company: data.companyName, channel: data.channel, step: data.step },
      'Scheduling outreach'
    );

    // Calculate delay to next business hour
    const now = new Date();
    const sendTime = getNextBusinessHour();
    const delay = sendTime.getTime() - now.getTime();

    const job = await this.queue.add('send-outreach', data, {
      delay: Math.max(0, delay),
      jobId: `outreach-${data.companyId}-${data.step}-${Date.now()}`,
    });

    return job;
  }

  /**
   * Schedule full sequence (3 steps)
   */
  async scheduleSequence(
    companyId: string,
    companyName: string,
    channel: OutreachChannel,
    contactName: string,
    contactTitle: string,
    primarySignal: string
  ): Promise<void> {
    logger.info(
      { companyId, companyName, channel },
      'Scheduling outreach sequence'
    );

    // Schedule step 1 immediately (at next business hour)
    await this.scheduleOutreach({
      companyId,
      companyName,
      channel,
      contactName,
      contactTitle,
      primarySignal,
      step: 1,
    });

    // Schedule step 2 for 3 days later
    await this.queue.add(
      'send-outreach',
      {
        companyId,
        companyName,
        channel,
        contactName,
        contactTitle,
        primarySignal,
        step: 2,
      },
      {
        delay: 3 * 24 * 60 * 60 * 1000, // 3 days
        jobId: `outreach-${companyId}-2-${Date.now()}`,
      }
    );

    // Schedule step 3 for 7 days later
    await this.queue.add(
      'send-outreach',
      {
        companyId,
        companyName,
        channel,
        contactName,
        contactTitle,
        primarySignal,
        step: 3,
      },
      {
        delay: 7 * 24 * 60 * 60 * 1000, // 7 days
        jobId: `outreach-${companyId}-3-${Date.now()}`,
      }
    );
  }

  /**
   * Start the worker to process jobs
   */
  startWorker(): void {
    if (this.worker) {
      logger.warn('Outreach worker already running');
      return;
    }

    const connection = getRedisClient();

    this.worker = new Worker<OutreachJobData>(
      QUEUE_NAMES.OUTREACH_SCHEDULER,
      async (job) => {
        await this.processJob(job);
      },
      {
        connection,
        concurrency: 1, // Sequential to respect rate limits
        limiter: {
          max: OUTREACH_TIMING.MAX_PER_COMPANY_PER_WEEK,
          duration: 7 * 24 * 60 * 60 * 1000, // Per week
        },
      }
    );

    this.worker.on('completed', (job) => {
      logger.info({ jobId: job.id }, 'Outreach job completed');
    });

    this.worker.on('failed', (job, error) => {
      logger.error(
        { jobId: job?.id, error: error.message },
        'Outreach job failed'
      );
    });

    logger.info('Outreach scheduler worker started');
  }

  /**
   * Stop the worker
   */
  async stopWorker(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
      logger.info('Outreach scheduler worker stopped');
    }
  }

  /**
   * Process a single outreach job
   */
  private async processJob(job: Job<OutreachJobData>): Promise<void> {
    const { companyId, companyName, channel, contactName, contactTitle, primarySignal, step } =
      job.data;

    logger.info(
      { jobId: job.id, company: companyName, step },
      'Processing outreach job'
    );

    const outreachRepo = getRepository(OutreachSequence);
    const researchRepo = getRepository(CompanyResearch);

    try {
      // Check if auto-outreach is enabled
      if (!FEATURE_FLAGS.AUTO_OUTREACH) {
        logger.info('Auto-outreach disabled, creating draft only');
      }

      // Get or generate research
      let research = await researchRepo.findOne({
        where: { twentyCompanyId: companyId },
        order: { generatedAt: 'DESC' },
      });

      if (!research) {
        logger.info({ companyId }, 'Generating research for outreach');
        const generated = await researcherService.generateResearch({
          companyId,
          companyName,
        });

        research = researchRepo.create({
          ...generated,
          twentyCompanyId: companyId,
        });
        await researchRepo.save(research);
      }

      // Generate outreach message
      const input: OutreachInput = {
        companyId,
        companyName,
        contact: { name: contactName, title: contactTitle },
        research: {
          id: research.id,
          twentyCompanyId: companyId,
          researchBrief: research.researchBrief || '',
          decisionMakers: research.decisionMakers || [],
          techStackDetected: research.techStackDetected || '',
          pitchAngle: research.pitchAngle || '',
          conversationStarters: research.conversationStarters || [],
          sources: research.sources || [],
          generatedAt: research.generatedAt,
          modelUsed: research.modelUsed || '',
          tokensUsed: research.tokensUsed || 0,
        },
        primarySignal,
        channel,
        step,
      };

      const output = await outreachGeneratorService.generateOutreach(input);

      // Save outreach sequence
      const outreach = outreachRepo.create({
        twentyCompanyId: companyId,
        channel,
        sequenceStep: step,
        messageContent: output.messageContent,
        personalizationData: output.personalizationUsed,
        scheduledAt: output.suggestedSendTime,
        status: FEATURE_FLAGS.AUTO_OUTREACH ? OutreachStatus.SCHEDULED : OutreachStatus.DRAFT,
      });

      await outreachRepo.save(outreach);

      // If auto-outreach is enabled, mark as sent (actual sending would be here)
      if (FEATURE_FLAGS.AUTO_OUTREACH && isBusinessHours()) {
        // TODO: Integrate with WhatsApp Business API / Email service
        outreach.status = OutreachStatus.SENT;
        outreach.sentAt = new Date();
        await outreachRepo.save(outreach);

        logger.info(
          { outreachId: outreach.id, channel },
          'Outreach sent'
        );
      } else {
        logger.info(
          { outreachId: outreach.id },
          'Outreach draft created for manual review'
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ jobId: job.id, error: message }, 'Outreach processing error');
      throw error;
    }
  }

  /**
   * Get queue stats
   */
  async getStats(): Promise<{
    waiting: number;
    active: number;
    delayed: number;
    completed: number;
    failed: number;
  }> {
    const [waiting, active, delayed, completed, failed] = await Promise.all([
      this.queue.getWaitingCount(),
      this.queue.getActiveCount(),
      this.queue.getDelayedCount(),
      this.queue.getCompletedCount(),
      this.queue.getFailedCount(),
    ]);

    return { waiting, active, delayed, completed, failed };
  }

  /**
   * Get scheduled outreach for a company
   */
  async getScheduledForCompany(companyId: string): Promise<Job<OutreachJobData>[]> {
    const delayed = await this.queue.getDelayed();
    return delayed.filter((job) => job.data.companyId === companyId);
  }

  /**
   * Cancel scheduled outreach for a company
   */
  async cancelForCompany(companyId: string): Promise<number> {
    const scheduled = await this.getScheduledForCompany(companyId);
    let cancelled = 0;

    for (const job of scheduled) {
      await job.remove();
      cancelled++;
    }

    logger.info({ companyId, cancelled }, 'Cancelled scheduled outreach');
    return cancelled;
  }
}

export const outreachSchedulerQueue = OutreachSchedulerQueue.getInstance();
export default outreachSchedulerQueue;
