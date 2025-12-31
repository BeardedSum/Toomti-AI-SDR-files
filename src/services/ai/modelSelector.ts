import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { createGroq } from '@ai-sdk/groq';
import { LanguageModel } from 'ai';
import { AIProvider, AIModel, AITaskType, MODEL_CONFIG, ModelConfig } from '@/types/ai';
import { logger } from '@/utils/logger';

// Initialize providers
const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY || '',
});

const groq = createGroq({
  apiKey: process.env.GROQ_API_KEY || '',
});

/**
 * Model selector service
 * Selects appropriate AI model based on task type
 */
export class ModelSelector {
  private static instance: ModelSelector;

  private constructor() {}

  static getInstance(): ModelSelector {
    if (!ModelSelector.instance) {
      ModelSelector.instance = new ModelSelector();
    }
    return ModelSelector.instance;
  }

  /**
   * Get model for a specific task type
   */
  getModel(taskType: AITaskType): LanguageModel {
    const config = MODEL_CONFIG[taskType];
    return this.getModelFromConfig(config);
  }

  /**
   * Get model configuration for a task type
   */
  getConfig(taskType: AITaskType): ModelConfig {
    return MODEL_CONFIG[taskType];
  }

  /**
   * Get model from configuration
   */
  private getModelFromConfig(config: ModelConfig): LanguageModel {
    switch (config.provider) {
      case AIProvider.GROQ:
        // Groq uses different model naming
        return groq('llama-3.2-3b-preview') as unknown as LanguageModel;
      case AIProvider.OPENROUTER:
        return openrouter(config.model) as unknown as LanguageModel;
      case AIProvider.TOGETHER:
        // Together AI accessed through OpenRouter
        return openrouter(config.model) as unknown as LanguageModel;
      default:
        logger.warn({ provider: config.provider }, 'Unknown provider, defaulting to OpenRouter');
        return openrouter(AIModel.CLAUDE_35_SONNET) as unknown as LanguageModel;
    }
  }

  /**
   * Get classification model (fast, free tier)
   */
  getClassificationModel(): LanguageModel {
    return this.getModel(AITaskType.CLASSIFY);
  }

  /**
   * Get research model (Claude for quality)
   */
  getResearchModel(): LanguageModel {
    return this.getModel(AITaskType.RESEARCH);
  }

  /**
   * Get outreach model (Claude with higher temp for creativity)
   */
  getOutreachModel(): LanguageModel {
    return this.getModel(AITaskType.OUTREACH);
  }

  /**
   * Get analysis model (DeepSeek for complex analysis)
   */
  getAnalysisModel(): LanguageModel {
    return this.getModel(AITaskType.ANALYSIS);
  }

  /**
   * Check if a model is available (API key configured)
   */
  isModelAvailable(taskType: AITaskType): boolean {
    const config = MODEL_CONFIG[taskType];
    switch (config.provider) {
      case AIProvider.GROQ:
        return !!process.env.GROQ_API_KEY;
      case AIProvider.OPENROUTER:
        return !!process.env.OPENROUTER_API_KEY;
      case AIProvider.TOGETHER:
        return !!process.env.TOGETHER_API_KEY || !!process.env.OPENROUTER_API_KEY;
      default:
        return false;
    }
  }

  /**
   * Get fallback model if primary is unavailable
   */
  getFallbackModel(taskType: AITaskType): LanguageModel | null {
    // If OpenRouter is available, use Claude as fallback for everything
    if (process.env.OPENROUTER_API_KEY) {
      return openrouter(AIModel.CLAUDE_35_SONNET) as unknown as LanguageModel;
    }
    // If Groq is available, use Llama as fallback
    if (process.env.GROQ_API_KEY) {
      return groq('llama-3.2-3b-preview') as unknown as LanguageModel;
    }
    return null;
  }
}

export const modelSelector = ModelSelector.getInstance();
export default modelSelector;
