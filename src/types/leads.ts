import { z } from 'zod';
import { SignalCategory, DistressSignal } from './signals';

/**
 * Lead recommendation levels
 */
export enum RecommendationType {
  HIGH_PRIORITY = 'HIGH_PRIORITY',
  MEDIUM = 'MEDIUM',
  LOW = 'LOW',
  DISQUALIFIED = 'DISQUALIFIED',
}

/**
 * Company sectors with different risk profiles
 */
export enum CompanySector {
  OIL_GAS = 'OIL_GAS',
  CONSTRUCTION = 'CONSTRUCTION',
  COLD_CHAIN = 'COLD_CHAIN',
  HAULAGE = 'HAULAGE',
  RIDE_HAILING = 'RIDE_HAILING',
  FMCG = 'FMCG',
  UNKNOWN = 'UNKNOWN',
}

/**
 * Company size categories
 */
export enum CompanySizeCategory {
  LARGE = 'LARGE', // 50+ vehicles
  MEDIUM = 'MEDIUM', // 20-49 vehicles
  SMALL = 'SMALL', // <20 vehicles
  UNKNOWN = 'UNKNOWN',
}

/**
 * Sector multipliers for scoring
 */
export const SECTOR_MULTIPLIERS: Record<CompanySector, number> = {
  [CompanySector.OIL_GAS]: 1.2,
  [CompanySector.CONSTRUCTION]: 1.1,
  [CompanySector.COLD_CHAIN]: 1.1,
  [CompanySector.HAULAGE]: 1.0,
  [CompanySector.RIDE_HAILING]: 0.9,
  [CompanySector.FMCG]: 1.0,
  [CompanySector.UNKNOWN]: 1.0,
};

/**
 * Size multipliers for scoring
 */
export const SIZE_MULTIPLIERS: Record<CompanySizeCategory, number> = {
  [CompanySizeCategory.LARGE]: 1.2,
  [CompanySizeCategory.MEDIUM]: 1.0,
  [CompanySizeCategory.SMALL]: 0.7,
  [CompanySizeCategory.UNKNOWN]: 1.0,
};

/**
 * Signal weights for scoring
 */
export const SIGNAL_WEIGHTS: Record<SignalCategory, number> = {
  [SignalCategory.THEFT_FRAUD]: 100,
  [SignalCategory.MANUAL_ADMIN]: 90,
  [SignalCategory.REACTIVE_MAINTENANCE]: 75,
  [SignalCategory.REGULATORY_FRICTION]: 70,
  [SignalCategory.LEGACY_TECH]: 60,
};

/**
 * Score components breakdown
 */
export interface ScoreComponents {
  manualAdmin: number;
  theftFraud: number;
  reactiveMaintenance: number;
  legacyTech: number;
  regulatoryFriction: number;
}

/**
 * Lead score result
 */
export interface LeadScore {
  totalScore: number;
  components: ScoreComponents;
  sectorMultiplier: number;
  sizeMultiplier: number;
  recommendation: RecommendationType;
}

/**
 * Company information for scoring
 */
export interface CompanyInfo {
  id?: string;
  name: string;
  sector: CompanySector;
  sizeCategory: CompanySizeCategory;
  website?: string;
  estimatedFleetSize?: number;
}

/**
 * Zod schema for score lead request
 */
export const ScoreLeadRequestSchema = z.object({
  companyId: z.string().uuid(),
  includeSignals: z.boolean().optional().default(false),
});

export type ScoreLeadRequest = z.infer<typeof ScoreLeadRequestSchema>;

/**
 * Score lead response
 */
export interface ScoreLeadResponse {
  totalScore: number;
  components: ScoreComponents;
  sectorMultiplier: number;
  sizeMultiplier: number;
  recommendation: RecommendationType;
  signals?: DistressSignal[];
}

/**
 * Lead entity interface
 */
export interface Lead {
  id: string;
  twentyCompanyId: string;
  companyName: string;
  sector: CompanySector;
  sizeCategory: CompanySizeCategory;
  totalScore: number;
  scoreComponents: ScoreComponents;
  sectorMultiplier: number;
  sizeMultiplier: number;
  recommendation: RecommendationType;
  calculatedAt: Date;
  validUntil: Date;
  createdAt: Date;
}

/**
 * Decision maker information
 */
export interface DecisionMaker {
  name: string;
  title: string;
  linkedin?: string;
  email?: string;
  phone?: string;
}

/**
 * Company research result
 */
export interface CompanyResearch {
  id: string;
  twentyCompanyId: string;
  researchBrief: string;
  decisionMakers: DecisionMaker[];
  techStackDetected: string;
  pitchAngle: string;
  conversationStarters: string[];
  sources: string[];
  generatedAt: Date;
  modelUsed: string;
  tokensUsed: number;
}

/**
 * Zod schema for generate research request
 */
export const GenerateResearchRequestSchema = z.object({
  companyId: z.string().uuid(),
  companyName: z.string().min(1),
  website: z.string().url().optional(),
  knownSignals: z.array(z.string()).optional(),
});

export type GenerateResearchRequest = z.infer<typeof GenerateResearchRequestSchema>;

/**
 * Generate research response
 */
export interface GenerateResearchResponse {
  researchId: string;
  brief: string;
  decisionMakers: DecisionMaker[];
  techStackDetected: string;
  pitchAngle: string;
  conversationStarters: string[];
  sources: string[];
  tokensUsed: number;
}
