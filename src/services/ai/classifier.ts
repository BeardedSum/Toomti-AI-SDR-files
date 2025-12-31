import { generateObject } from 'ai';
import { z } from 'zod';
import { modelSelector } from './modelSelector';
import { safetyLayer } from './safetyLayer';
import { logger, logAIRequest } from '@/utils/logger';
import { AIError } from '@/utils/errors';
import { AITaskType, AIModel } from '@/types/ai';
import {
  ClassificationResult,
  ClassificationResultSchema,
  JobPostInput,
  SignalCategory,
  FLEET_KEYWORDS,
} from '@/types/signals';
import { buildClassifierPrompt, containsFleetKeywords } from '@/prompts/distressClassifier';

/**
 * Job post classification service
 * Uses AI to detect distress signals in fleet-related job postings
 */
export class ClassifierService {
  private static instance: ClassifierService;

  private constructor() {}

  static getInstance(): ClassifierService {
    if (!ClassifierService.instance) {
      ClassifierService.instance = new ClassifierService();
    }
    return ClassifierService.instance;
  }

  /**
   * Classify a job post for fleet relevance and distress signals
   */
  async classifyJobPost(jobPost: JobPostInput): Promise<ClassificationResult> {
    const startTime = Date.now();
    const config = modelSelector.getConfig(AITaskType.CLASSIFY);

    logger.info(
      { company: jobPost.company, title: jobPost.title },
      'Classifying job post'
    );

    // Quick keyword pre-filter (saves API calls)
    const combinedText = `${jobPost.title} ${jobPost.description}`;
    if (!containsFleetKeywords(combinedText)) {
      logger.info({ company: jobPost.company }, 'Quick filter: Not fleet-related');
      return this.createNonFleetResult(jobPost.company);
    }

    try {
      const prompt = buildClassifierPrompt({
        jobTitle: jobPost.title,
        companyName: jobPost.company,
        description: jobPost.description,
      });

      const model = modelSelector.getClassificationModel();

      const { object, usage } = await generateObject({
        model,
        schema: ClassificationResultSchema,
        prompt,
        temperature: config.temperature,
        maxTokens: config.maxTokens,
      });

      // Validate output
      const validationResult = safetyLayer.validateClassificationOutput({
        is_fleet_related: object.is_fleet_related,
        total_score: object.total_score,
        confidence: object.confidence,
      });

      if (!validationResult.isValid) {
        logger.warn(
          { issues: validationResult.issues },
          'Classification output validation failed'
        );
      }

      const latencyMs = Date.now() - startTime;

      logAIRequest(AITaskType.CLASSIFY, AIModel.LLAMA_32_3B, {
        inputTokens: usage?.promptTokens || 0,
        outputTokens: usage?.completionTokens || 0,
        latencyMs,
        success: true,
      });

      logger.info(
        {
          company: jobPost.company,
          isFleetRelated: object.is_fleet_related,
          score: object.total_score,
          latencyMs,
        },
        'Classification completed'
      );

      return object;
    } catch (error) {
      const latencyMs = Date.now() - startTime;
      const message = error instanceof Error ? error.message : 'Unknown error';

      logAIRequest(AITaskType.CLASSIFY, AIModel.LLAMA_32_3B, {
        inputTokens: 0,
        outputTokens: 0,
        latencyMs,
        success: false,
        error: message,
      });

      logger.error(
        { company: jobPost.company, error: message },
        'Classification failed'
      );

      throw new AIError(`Failed to classify job post: ${message}`);
    }
  }

  /**
   * Batch classify multiple job posts
   */
  async classifyBatch(
    jobPosts: JobPostInput[],
    concurrency: number = 5
  ): Promise<Map<string, ClassificationResult>> {
    const results = new Map<string, ClassificationResult>();
    const batches: JobPostInput[][] = [];

    // Split into batches
    for (let i = 0; i < jobPosts.length; i += concurrency) {
      batches.push(jobPosts.slice(i, i + concurrency));
    }

    for (const batch of batches) {
      const batchResults = await Promise.all(
        batch.map(async (post) => {
          try {
            const result = await this.classifyJobPost(post);
            return { url: post.sourceUrl, result };
          } catch (error) {
            logger.warn(
              { url: post.sourceUrl },
              'Batch classification failed for post'
            );
            return {
              url: post.sourceUrl,
              result: this.createNonFleetResult(post.company),
            };
          }
        })
      );

      for (const { url, result } of batchResults) {
        results.set(url, result);
      }
    }

    return results;
  }

  /**
   * Create a non-fleet result for quick filtering
   */
  private createNonFleetResult(companyName: string): ClassificationResult {
    return {
      is_fleet_related: false,
      company_name: companyName,
      distress_scores: {
        manual_admin: 0,
        theft_fraud: 0,
        reactive_maintenance: 0,
        legacy_tech: 0,
        regulatory_friction: 0,
      },
      total_score: 0,
      primary_signal: SignalCategory.MANUAL_ADMIN,
      evidence: [],
      confidence: 100,
    };
  }

  /**
   * Get the primary distress signal from scores
   */
  getPrimarySignal(scores: ClassificationResult['distress_scores']): SignalCategory {
    const entries = Object.entries(scores) as [string, number][];
    const sorted = entries.sort((a, b) => b[1] - a[1]);

    const signalMap: Record<string, SignalCategory> = {
      manual_admin: SignalCategory.MANUAL_ADMIN,
      theft_fraud: SignalCategory.THEFT_FRAUD,
      reactive_maintenance: SignalCategory.REACTIVE_MAINTENANCE,
      legacy_tech: SignalCategory.LEGACY_TECH,
      regulatory_friction: SignalCategory.REGULATORY_FRICTION,
    };

    return signalMap[sorted[0][0]] || SignalCategory.MANUAL_ADMIN;
  }
}

export const classifierService = ClassifierService.getInstance();
export default classifierService;
