import { generateText } from 'ai';
import { modelSelector } from './modelSelector';
import { safetyLayer } from './safetyLayer';
import { logger, logAIRequest } from '@/utils/logger';
import { AIError } from '@/utils/errors';
import { AITaskType, AIModel, OutreachChannel, SEQUENCE_CONFIGS } from '@/types/ai';
import { CompanyResearch, DecisionMaker } from '@/types/leads';
import { buildWhatsAppPrompt, buildEmailPrompt, validateOutreachMessage } from '@/prompts/outreachGenerator';
import { generateId, getNextBusinessHour } from '@/utils';

/**
 * Outreach input interface
 */
export interface OutreachInput {
  companyId: string;
  companyName: string;
  contact: DecisionMaker;
  research: CompanyResearch;
  primarySignal: string;
  channel: OutreachChannel;
  step: number;
}

/**
 * Outreach output interface
 */
export interface OutreachOutput {
  id: string;
  messageContent: string;
  personalizationUsed: Record<string, string>;
  suggestedSendTime: Date;
  step: number;
  channel: OutreachChannel;
}

/**
 * Outreach generation service
 * Uses AI to generate personalized sales messages
 */
export class OutreachGeneratorService {
  private static instance: OutreachGeneratorService;

  private constructor() {}

  static getInstance(): OutreachGeneratorService {
    if (!OutreachGeneratorService.instance) {
      OutreachGeneratorService.instance = new OutreachGeneratorService();
    }
    return OutreachGeneratorService.instance;
  }

  /**
   * Generate outreach message
   */
  async generateOutreach(input: OutreachInput): Promise<OutreachOutput> {
    const startTime = Date.now();
    const config = modelSelector.getConfig(AITaskType.OUTREACH);
    const stepConfig = SEQUENCE_CONFIGS[input.step] || SEQUENCE_CONFIGS[1];

    logger.info(
      {
        companyId: input.companyId,
        channel: input.channel,
        step: input.step,
      },
      'Generating outreach message'
    );

    try {
      // Build prompt based on channel
      const prompt = this.buildPrompt(input);
      const model = modelSelector.getOutreachModel();

      const { text, usage } = await generateText({
        model,
        prompt,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
      });

      // Clean and validate the message
      let messageContent = this.cleanMessage(text);

      // Validate against safety rules
      const channelType = input.channel === OutreachChannel.EMAIL ? 'email' : 'whatsapp';
      const validation = validateOutreachMessage(messageContent, input.step, channelType);

      if (!validation.isValid) {
        logger.warn(
          { issues: validation.issues },
          'Outreach message validation failed, attempting cleanup'
        );
        messageContent = this.attemptMessageCleanup(messageContent, validation.issues);
      }

      // Additional safety layer validation
      const safetyResult = safetyLayer.validateOutreachMessage(messageContent, {
        maxLength: stepConfig.maxLength,
        allowEmojis: stepConfig.emoji,
        step: input.step,
      });

      if (!safetyResult.isValid) {
        logger.warn(
          { issues: safetyResult.issues },
          'Safety validation failed'
        );
        // Don't throw, but log for monitoring
      }

      const latencyMs = Date.now() - startTime;

      logAIRequest(AITaskType.OUTREACH, AIModel.CLAUDE_35_SONNET, {
        inputTokens: usage?.promptTokens || 0,
        outputTokens: usage?.completionTokens || 0,
        latencyMs,
        success: true,
      });

      const output: OutreachOutput = {
        id: generateId(),
        messageContent,
        personalizationUsed: this.extractPersonalization(messageContent, input),
        suggestedSendTime: getNextBusinessHour(),
        step: input.step,
        channel: input.channel,
      };

      logger.info(
        {
          companyId: input.companyId,
          messageLength: messageContent.length,
          latencyMs,
        },
        'Outreach generation completed'
      );

      return output;
    } catch (error) {
      const latencyMs = Date.now() - startTime;
      const message = error instanceof Error ? error.message : 'Unknown error';

      logAIRequest(AITaskType.OUTREACH, AIModel.CLAUDE_35_SONNET, {
        inputTokens: 0,
        outputTokens: 0,
        latencyMs,
        success: false,
        error: message,
      });

      logger.error(
        { companyId: input.companyId, error: message },
        'Outreach generation failed'
      );

      throw new AIError(`Failed to generate outreach: ${message}`);
    }
  }

  /**
   * Generate full sequence (3 messages)
   */
  async generateSequence(
    input: Omit<OutreachInput, 'step'>
  ): Promise<OutreachOutput[]> {
    const sequence: OutreachOutput[] = [];

    for (let step = 1; step <= 3; step++) {
      const output = await this.generateOutreach({ ...input, step });
      sequence.push(output);
    }

    return sequence;
  }

  /**
   * Build prompt based on channel
   */
  private buildPrompt(input: OutreachInput): string {
    const promptData = {
      companyName: input.companyName,
      contactName: input.contact.name,
      contactTitle: input.contact.title,
      primarySignal: input.primarySignal,
      researchBrief: input.research.pitchAngle || input.research.researchBrief || '',
      step: input.step,
    };

    switch (input.channel) {
      case OutreachChannel.EMAIL:
        return buildEmailPrompt(promptData);
      case OutreachChannel.WHATSAPP:
      case OutreachChannel.LINKEDIN:
      default:
        return buildWhatsAppPrompt(promptData);
    }
  }

  /**
   * Clean generated message
   */
  private cleanMessage(text: string): string {
    return text
      .trim()
      .replace(/^["']|["']$/g, '') // Remove surrounding quotes
      .replace(/^\[.*?\]\s*/g, '') // Remove any bracketed prefixes
      .replace(/\n{3,}/g, '\n\n') // Normalize multiple newlines
      .trim();
  }

  /**
   * Attempt to fix common message issues
   */
  private attemptMessageCleanup(message: string, issues: string[]): string {
    let cleaned = message;

    for (const issue of issues) {
      // Remove spam triggers
      if (issue.includes('spam trigger')) {
        const spamWords = [
          'guaranteed',
          'act now',
          'limited time',
          'urgent',
          "don't miss",
        ];
        for (const word of spamWords) {
          const regex = new RegExp(word, 'gi');
          cleaned = cleaned.replace(regex, '');
        }
      }

      // Truncate if too long
      if (issue.includes('character limit')) {
        const limitMatch = issue.match(/(\d+)/);
        if (limitMatch) {
          const limit = parseInt(limitMatch[1], 10);
          if (cleaned.length > limit) {
            cleaned = cleaned.substring(0, limit - 3) + '...';
          }
        }
      }
    }

    return cleaned.trim();
  }

  /**
   * Extract personalization variables used
   */
  private extractPersonalization(
    message: string,
    input: OutreachInput
  ): Record<string, string> {
    const personalization: Record<string, string> = {};

    if (message.includes(input.companyName)) {
      personalization.companyName = input.companyName;
    }
    if (message.includes(input.contact.name)) {
      personalization.contactName = input.contact.name;
    }
    if (input.contact.title && message.includes(input.contact.title)) {
      personalization.contactTitle = input.contact.title;
    }

    return personalization;
  }
}

export const outreachGeneratorService = OutreachGeneratorService.getInstance();
export default outreachGeneratorService;
