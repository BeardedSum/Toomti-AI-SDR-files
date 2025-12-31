import { Request, Response } from 'express';
import { getRepository } from '@/config/database';
import { OutreachSequence } from '@/models/OutreachSequence';
import { CompanyResearch } from '@/models/CompanyResearch';
import { outreachGeneratorService } from '@/services/ai/outreachGen';
import { outreachSchedulerQueue } from '@/services/queue/outreachScheduler';
import { logger } from '@/utils/logger';
import { NotFoundError, ValidationError } from '@/utils/errors';
import { OutreachChannel, OutreachStatus, GenerateOutreachRequest } from '@/types/ai';

/**
 * Outreach controller
 * Handles outreach generation API endpoints
 */
export class OutreachController {
  /**
   * Generate outreach message
   * POST /api/outreach/generate
   */
  async generateOutreach(req: Request, res: Response): Promise<void> {
    const request = req.body as GenerateOutreachRequest & {
      companyName: string;
      contactName: string;
      contactTitle: string;
      primarySignal: string;
    };

    logger.info(
      { companyId: request.companyId, channel: request.channel, step: request.sequenceStep },
      'Generating outreach'
    );

    // Get research
    const researchRepo = getRepository(CompanyResearch);
    const research = await researchRepo.findOne({
      where: { id: request.researchId },
    });

    if (!research) {
      throw new NotFoundError('Research', request.researchId);
    }

    // Generate outreach
    const output = await outreachGeneratorService.generateOutreach({
      companyId: request.companyId,
      companyName: request.companyName,
      contact: { name: request.contactName, title: request.contactTitle },
      research: {
        id: research.id,
        twentyCompanyId: research.twentyCompanyId,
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
      primarySignal: request.primarySignal,
      channel: request.channel,
      step: request.sequenceStep,
    });

    // Save to database
    const outreachRepo = getRepository(OutreachSequence);
    const entity = outreachRepo.create({
      twentyCompanyId: request.companyId,
      twentyPersonId: request.personId,
      channel: request.channel,
      sequenceStep: request.sequenceStep,
      messageContent: output.messageContent,
      personalizationData: output.personalizationUsed,
      scheduledAt: output.suggestedSendTime,
      status: OutreachStatus.DRAFT,
    });

    await outreachRepo.save(entity);

    res.json({
      success: true,
      data: {
        outreachId: entity.id,
        messageContent: output.messageContent,
        personalizationUsed: output.personalizationUsed,
        suggestedSendTime: output.suggestedSendTime.toISOString(),
      },
    });
  }

  /**
   * Get outreach by ID
   * GET /api/outreach/:id
   */
  async getOutreach(req: Request, res: Response): Promise<void> {
    const { id } = req.params;

    const outreachRepo = getRepository(OutreachSequence);
    const outreach = await outreachRepo.findOne({ where: { id } });

    if (!outreach) {
      throw new NotFoundError('Outreach', id);
    }

    res.json({
      success: true,
      data: outreach,
    });
  }

  /**
   * Get outreach for a company
   * GET /api/outreach/company/:companyId
   */
  async getCompanyOutreach(req: Request, res: Response): Promise<void> {
    const { companyId } = req.params;

    const outreachRepo = getRepository(OutreachSequence);
    const sequences = await outreachRepo.find({
      where: { twentyCompanyId: companyId },
      order: { sequenceStep: 'ASC', createdAt: 'DESC' },
    });

    res.json({
      success: true,
      data: sequences,
    });
  }

  /**
   * List all outreach
   * GET /api/outreach
   */
  async listOutreach(req: Request, res: Response): Promise<void> {
    const { page = 1, limit = 20, status, channel } = req.query;

    const outreachRepo = getRepository(OutreachSequence);
    const queryBuilder = outreachRepo.createQueryBuilder('outreach');

    if (status) {
      queryBuilder.andWhere('outreach.status = :status', { status });
    }

    if (channel) {
      queryBuilder.andWhere('outreach.channel = :channel', { channel });
    }

    const total = await queryBuilder.getCount();

    const outreach = await queryBuilder
      .orderBy('outreach.created_at', 'DESC')
      .skip((Number(page) - 1) * Number(limit))
      .take(Number(limit))
      .getMany();

    res.json({
      success: true,
      data: outreach,
      meta: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  }

  /**
   * Update outreach status
   * PATCH /api/outreach/:id/status
   */
  async updateStatus(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    const { status } = req.body;

    if (!Object.values(OutreachStatus).includes(status)) {
      throw new ValidationError('Invalid status', [
        { field: 'status', issue: 'Must be a valid OutreachStatus' },
      ]);
    }

    const outreachRepo = getRepository(OutreachSequence);
    const outreach = await outreachRepo.findOne({ where: { id } });

    if (!outreach) {
      throw new NotFoundError('Outreach', id);
    }

    outreach.status = status;

    if (status === OutreachStatus.SENT) {
      outreach.sentAt = new Date();
    } else if (status === OutreachStatus.REPLIED) {
      outreach.responseReceivedAt = new Date();
    }

    await outreachRepo.save(outreach);

    res.json({
      success: true,
      data: outreach,
    });
  }

  /**
   * Schedule outreach sequence
   * POST /api/outreach/schedule
   */
  async scheduleSequence(req: Request, res: Response): Promise<void> {
    const {
      companyId,
      companyName,
      channel,
      contactName,
      contactTitle,
      primarySignal,
    } = req.body;

    await outreachSchedulerQueue.scheduleSequence(
      companyId,
      companyName,
      channel as OutreachChannel,
      contactName,
      contactTitle,
      primarySignal
    );

    res.json({
      success: true,
      data: {
        message: 'Outreach sequence scheduled',
        steps: 3,
      },
    });
  }

  /**
   * Cancel scheduled outreach for a company
   * DELETE /api/outreach/company/:companyId/scheduled
   */
  async cancelScheduled(req: Request, res: Response): Promise<void> {
    const { companyId } = req.params;

    const cancelled = await outreachSchedulerQueue.cancelForCompany(companyId);

    res.json({
      success: true,
      data: {
        cancelled,
        message: `Cancelled ${cancelled} scheduled outreach`,
      },
    });
  }

  /**
   * Get queue stats
   * GET /api/outreach/queue/stats
   */
  async getQueueStats(req: Request, res: Response): Promise<void> {
    const stats = await outreachSchedulerQueue.getStats();

    res.json({
      success: true,
      data: stats,
    });
  }

  /**
   * Update outreach content (manual edit)
   * PATCH /api/outreach/:id/content
   */
  async updateContent(req: Request, res: Response): Promise<void> {
    const { id } = req.params;
    const { messageContent } = req.body;

    if (!messageContent || messageContent.length < 10) {
      throw new ValidationError('Invalid content', [
        { field: 'messageContent', issue: 'Must be at least 10 characters' },
      ]);
    }

    const outreachRepo = getRepository(OutreachSequence);
    const outreach = await outreachRepo.findOne({ where: { id } });

    if (!outreach) {
      throw new NotFoundError('Outreach', id);
    }

    if (outreach.status === OutreachStatus.SENT) {
      throw new ValidationError('Cannot edit sent message', [
        { field: 'status', issue: 'Message already sent' },
      ]);
    }

    outreach.messageContent = messageContent;
    await outreachRepo.save(outreach);

    res.json({
      success: true,
      data: outreach,
    });
  }
}

export const outreachController = new OutreachController();
export default outreachController;
