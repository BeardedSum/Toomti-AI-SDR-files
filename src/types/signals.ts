import { z } from 'zod';

/**
 * Signal categories representing types of operational distress
 */
export enum SignalCategory {
  MANUAL_ADMIN = 'MANUAL_ADMIN',
  THEFT_FRAUD = 'THEFT_FRAUD',
  REACTIVE_MAINTENANCE = 'REACTIVE_MAINTENANCE',
  LEGACY_TECH = 'LEGACY_TECH',
  REGULATORY_FRICTION = 'REGULATORY_FRICTION',
}

/**
 * Source types for distress signals
 */
export enum SignalSourceType {
  JOB_POST = 'JOB_POST',
  NEWS = 'NEWS',
  WEB_SCRAPE = 'WEB_SCRAPE',
  TECH_FOOTPRINT = 'TECH_FOOTPRINT',
}

/**
 * Job board sources
 */
export enum JobBoardSource {
  JOBBERMAN = 'JOBBERMAN',
  MYJOBMAG = 'MYJOBMAG',
  LINKEDIN = 'LINKEDIN',
}

/**
 * Zod schema for distress scores from AI classification
 */
export const DistressScoresSchema = z.object({
  manual_admin: z.number().min(0).max(100),
  theft_fraud: z.number().min(0).max(100),
  reactive_maintenance: z.number().min(0).max(100),
  legacy_tech: z.number().min(0).max(100),
  regulatory_friction: z.number().min(0).max(100),
});

export type DistressScores = z.infer<typeof DistressScoresSchema>;

/**
 * Zod schema for AI classification output
 */
export const ClassificationResultSchema = z.object({
  is_fleet_related: z.boolean(),
  company_name: z.string(),
  distress_scores: DistressScoresSchema,
  total_score: z.number().min(0).max(100),
  primary_signal: z.nativeEnum(SignalCategory),
  evidence: z.array(z.string()),
  confidence: z.number().min(0).max(100),
});

export type ClassificationResult = z.infer<typeof ClassificationResultSchema>;

/**
 * Input for job post classification
 */
export interface JobPostInput {
  title: string;
  company: string;
  description: string;
  sourceUrl: string;
  source: JobBoardSource;
}

/**
 * Scraped job post data
 */
export interface ScrapedJobPost {
  title: string;
  company: string;
  description: string;
  location?: string;
  sourceUrl: string;
  postedAt?: Date;
  source: JobBoardSource;
}

/**
 * Zod schema for processing signal request
 */
export const ProcessSignalRequestSchema = z.object({
  sourceType: z.nativeEnum(SignalSourceType),
  sourceUrl: z.string().url(),
  rawContent: z.string().min(1),
});

export type ProcessSignalRequest = z.infer<typeof ProcessSignalRequestSchema>;

/**
 * Response from signal processing
 */
export interface ProcessSignalResponse {
  signalId: string;
  companyName: string;
  distressScore: number;
  primaryCategory: SignalCategory;
  evidence: string[];
  matchedCompanyId?: string;
}

/**
 * Distress signal entity interface
 */
export interface DistressSignal {
  id: string;
  twentyCompanyId?: string;
  signalType: SignalSourceType;
  signalCategory: SignalCategory;
  sourceUrl: string;
  rawContent: string;
  extractedEvidence: string[];
  signalScore: number;
  detectedAt: Date;
  processed: boolean;
  createdAt: Date;
}

/**
 * Fleet-related keywords for quick filtering
 */
export const FLEET_KEYWORDS = [
  'fleet',
  'logistics',
  'haulage',
  'truck',
  'driver',
  'waybill',
  'gps',
  'tracking',
  'transport',
  'vehicle',
  'fuel',
  'diesel',
  'maintenance',
  'workshop',
  'spare parts',
  'dispatch',
  'delivery',
  'tanker',
  'trailer',
  'heavy duty',
  'commercial vehicle',
] as const;

/**
 * Distress indicator keywords by category
 */
export const DISTRESS_KEYWORDS: Record<SignalCategory, string[]> = {
  [SignalCategory.MANUAL_ADMIN]: [
    'excel proficiency',
    'manual reporting',
    'waybill reconciliation',
    'daily logbook',
    'paper-based',
    'data entry',
    'record keeping',
  ],
  [SignalCategory.THEFT_FRAUD]: [
    'short landing',
    'product diversion',
    'fuel audit',
    'stock variance',
    'fuel management',
    'loss prevention',
    'security audit',
  ],
  [SignalCategory.REACTIVE_MAINTENANCE]: [
    'breakdown recovery',
    'spare parts sourcing',
    'workshop management',
    'vulcanizer',
    'emergency repair',
    'roadside assistance',
    'mechanic',
  ],
  [SignalCategory.LEGACY_TECH]: [
    'tramigo',
    'sms tracking',
    'manual gps',
    't23 fleet',
    'basic tracking',
    'spreadsheet',
  ],
  [SignalCategory.REGULATORY_FRICTION]: [
    'vio liaison',
    'frsc audit',
    'police escort',
    'recovery operations',
    'road safety',
    'compliance officer',
    'regulatory',
  ],
};
