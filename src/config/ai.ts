import 'dotenv/config';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { createGroq } from '@ai-sdk/groq';
import { AIProvider, AIModel, AITaskType, MODEL_CONFIG } from '@/types/ai';

/**
 * OpenRouter provider for Claude and other models
 */
export const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY || '',
});

/**
 * Groq provider for fast Llama inference
 */
export const groq = createGroq({
  apiKey: process.env.GROQ_API_KEY || '',
});

/**
 * Get the appropriate model for a task
 */
export function getModelForTask(taskType: AITaskType) {
  const config = MODEL_CONFIG[taskType];

  switch (config.provider) {
    case AIProvider.GROQ:
      // Groq uses different model naming
      return groq('llama-3.2-3b-preview');
    case AIProvider.OPENROUTER:
      return openrouter(config.model);
    case AIProvider.TOGETHER:
      // Together AI through OpenRouter
      return openrouter(config.model);
    default:
      return openrouter(AIModel.CLAUDE_35_SONNET);
  }
}

/**
 * Get model configuration for a task
 */
export function getModelConfig(taskType: AITaskType) {
  return MODEL_CONFIG[taskType];
}

/**
 * AI configuration constants
 */
export const AI_CONFIG = {
  defaultTemperature: 0.3,
  maxRetries: 3,
  retryDelayMs: 1000,
  timeout: 60000, // 60 seconds
} as const;

/**
 * Model costs per 1K tokens (approximate)
 */
export const MODEL_COSTS = {
  [AIModel.CLAUDE_35_SONNET]: {
    input: 0.003,
    output: 0.015,
  },
  [AIModel.LLAMA_32_3B]: {
    input: 0,
    output: 0,
  },
  [AIModel.DEEPSEEK_R1]: {
    input: 0.001,
    output: 0.001,
  },
} as const;

/**
 * Calculate estimated cost for a request
 */
export function estimateCost(
  model: AIModel,
  inputTokens: number,
  outputTokens: number
): number {
  const costs = MODEL_COSTS[model];
  return (inputTokens / 1000) * costs.input + (outputTokens / 1000) * costs.output;
}
