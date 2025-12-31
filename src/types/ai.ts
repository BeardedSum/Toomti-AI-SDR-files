import { z } from 'zod';

/**
 * AI model provider types
 */
export enum AIProvider {
  OPENROUTER = 'openrouter',
  GROQ = 'groq',
  TOGETHER = 'together',
}

/**
 * Available AI models
 */
export enum AIModel {
  CLAUDE_35_SONNET = 'anthropic/claude-3.5-sonnet',
  LLAMA_32_3B = 'meta-llama/llama-3.2-3b-instruct',
  DEEPSEEK_R1 = 'deepseek/deepseek-r1',
}

/**
 * AI task types
 */
export enum AITaskType {
  CLASSIFY = 'classify',
  RESEARCH = 'research',
  OUTREACH = 'outreach',
  ANALYSIS = 'analysis',
}

/**
 * Model configuration for different tasks
 */
export interface ModelConfig {
  model: AIModel;
  provider: AIProvider;
  maxTokens: number;
  temperature: number;
}

/**
 * Model selector configuration
 */
export const MODEL_CONFIG: Record<AITaskType, ModelConfig> = {
  [AITaskType.CLASSIFY]: {
    model: AIModel.LLAMA_32_3B,
    provider: AIProvider.GROQ,
    maxTokens: 500,
    temperature: 0.1,
  },
  [AITaskType.RESEARCH]: {
    model: AIModel.CLAUDE_35_SONNET,
    provider: AIProvider.OPENROUTER,
    maxTokens: 2000,
    temperature: 0.3,
  },
  [AITaskType.OUTREACH]: {
    model: AIModel.CLAUDE_35_SONNET,
    provider: AIProvider.OPENROUTER,
    maxTokens: 1000,
    temperature: 0.7,
  },
  [AITaskType.ANALYSIS]: {
    model: AIModel.DEEPSEEK_R1,
    provider: AIProvider.TOGETHER,
    maxTokens: 4000,
    temperature: 0.2,
  },
};

/**
 * AI request tracking
 */
export interface AIRequestMetrics {
  taskType: AITaskType;
  model: AIModel;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  latencyMs: number;
  success: boolean;
  error?: string;
}

/**
 * Outreach channel types
 */
export enum OutreachChannel {
  WHATSAPP = 'WHATSAPP',
  EMAIL = 'EMAIL',
  LINKEDIN = 'LINKEDIN',
}

/**
 * Outreach sequence status
 */
export enum OutreachStatus {
  DRAFT = 'DRAFT',
  SCHEDULED = 'SCHEDULED',
  SENT = 'SENT',
  REPLIED = 'REPLIED',
  BOUNCED = 'BOUNCED',
}

/**
 * Sequence step configuration
 */
export interface SequenceStepConfig {
  maxLength: number;
  tone: 'curious' | 'helpful' | 'direct';
  cta: 'question' | 'insight' | 'demo';
  emoji: boolean;
}

/**
 * Sequence configurations by step number
 */
export const SEQUENCE_CONFIGS: Record<number, SequenceStepConfig> = {
  1: {
    maxLength: 160,
    tone: 'curious',
    cta: 'question',
    emoji: false,
  },
  2: {
    maxLength: 250,
    tone: 'helpful',
    cta: 'insight',
    emoji: false,
  },
  3: {
    maxLength: 200,
    tone: 'direct',
    cta: 'demo',
    emoji: true,
  },
};

/**
 * Zod schema for generate outreach request
 */
export const GenerateOutreachRequestSchema = z.object({
  companyId: z.string().uuid(),
  personId: z.string().uuid().optional(),
  channel: z.nativeEnum(OutreachChannel),
  researchId: z.string().uuid(),
  sequenceStep: z.number().min(1).max(5),
});

export type GenerateOutreachRequest = z.infer<typeof GenerateOutreachRequestSchema>;

/**
 * Generate outreach response
 */
export interface GenerateOutreachResponse {
  outreachId: string;
  messageContent: string;
  personalizationUsed: Record<string, string>;
  suggestedSendTime: string;
}

/**
 * Outreach sequence entity
 */
export interface OutreachSequence {
  id: string;
  twentyCompanyId: string;
  twentyPersonId?: string;
  channel: OutreachChannel;
  sequenceStep: number;
  messageContent: string;
  personalizationData: Record<string, string>;
  scheduledAt?: Date;
  sentAt?: Date;
  status: OutreachStatus;
  responseReceivedAt?: Date;
  createdAt: Date;
}

/**
 * Spam trigger words to avoid
 */
export const SPAM_TRIGGERS = [
  'guaranteed',
  'act now',
  'limited time',
  'urgent',
  "don't miss",
  'free trial',
  'no obligation',
  'exclusive offer',
  'once in a lifetime',
  'risk free',
] as const;

/**
 * Competitor names for safety checks
 */
export const COMPETITORS = ['cartrack', 'tramigo', 'ctrack', 'frotcom', 'mix telematics'] as const;

/**
 * Safety validation result
 */
export interface SafetyValidationResult {
  isValid: boolean;
  issues: string[];
}
