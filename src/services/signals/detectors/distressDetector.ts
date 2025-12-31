/**
 * Distress Signal Detector
 *
 * AI-powered detection of operational distress signals in content.
 * Analyzes text for pain points, operational challenges, and buying signals.
 */

import { generateObject } from 'ai';
import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { z } from 'zod';
import { logger } from '@/utils/logger';
import { config } from '@/config';
import {
  Signal,
  SignalCategory,
  SignalSourceType,
  DetectorResult,
  DISTRESS_KEYWORDS,
} from '../types';

/**
 * Schema for AI distress detection response
 */
const DistressDetectionSchema = z.object({
  isFleetRelated: z.boolean(),
  companyName: z.string().optional(),
  signals: z.array(
    z.object({
      category: z.enum([
        'MANUAL_ADMIN',
        'THEFT_FRAUD',
        'REACTIVE_MAINTENANCE',
        'LEGACY_TECH',
        'REGULATORY_FRICTION',
        'EXPANSION',
        'FINANCIAL_DISTRESS',
        'LEADERSHIP_CHANGE',
        'HIRING_SURGE',
        'DOWNSIZING',
      ]),
      score: z.number().min(0).max(100),
      confidence: z.number().min(0).max(100),
      evidence: z.array(z.string()),
    })
  ),
  overallDistressScore: z.number().min(0).max(100),
  primarySignal: z.string().optional(),
  summary: z.string().optional(),
});

type DistressDetectionResult = z.infer<typeof DistressDetectionSchema>;

/**
 * Prompt template for distress signal detection
 */
const DISTRESS_DETECTION_PROMPT = `
You are an expert at analyzing text content to detect signs of operational distress in fleet/logistics companies.

Analyze the following content and identify any distress signals that indicate a company might benefit from fleet management software.

DISTRESS SIGNAL CATEGORIES:
1. MANUAL_ADMIN - Manual processes, Excel-based tracking, paper-based systems, WhatsApp coordination
2. THEFT_FRAUD - Fuel theft concerns, unauthorized vehicle use, discrepancies, audit issues
3. REACTIVE_MAINTENANCE - Breakdown mentions, emergency repairs, unplanned downtime, high repair costs
4. LEGACY_TECH - Outdated systems, basic GPS-only tracking, mentions of Tramigo or similar legacy systems
5. REGULATORY_FRICTION - FRSC, LASMOTA, permit issues, compliance challenges, fines
6. EXPANSION - Fleet growth, new routes, hiring drivers, scaling operations
7. FINANCIAL_DISTRESS - Cost cutting, budget constraints, losses, cash flow problems
8. LEADERSHIP_CHANGE - New CEO/MD, management restructuring, ownership changes
9. HIRING_SURGE - Multiple vacancies, urgent hiring, bulk recruitment
10. DOWNSIZING - Layoffs, closures, reducing fleet size

For each signal detected:
- Score 0-100 based on strength of evidence (100 = very clear signal)
- Provide confidence level 0-100 (100 = very confident)
- List specific evidence from the text

CONTENT TO ANALYZE:
{{content}}

SOURCE TYPE: {{sourceType}}
`;

/**
 * Distress Detector Class
 */
export class DistressDetector {
  private openrouter: ReturnType<typeof createOpenRouter>;
  private enableAI: boolean;

  constructor() {
    this.openrouter = createOpenRouter({
      apiKey: config.openrouterApiKey,
    });
    this.enableAI = !!config.openrouterApiKey;
  }

  /**
   * Detect distress signals in any content using AI
   */
  async detectSignals(content: string, sourceType: SignalSourceType): Promise<Signal[]> {
    logger.info({ sourceType, contentLength: content.length }, 'DistressDetector.detectSignals');

    // First, do keyword-based detection (fast, free)
    const keywordSignals = this.detectByKeywords(content, sourceType);

    // If AI is not configured or content is too short, return keyword-based results
    if (!this.enableAI || content.length < 100) {
      return keywordSignals;
    }

    try {
      // Use AI for deeper analysis
      const aiSignals = await this.detectByAI(content, sourceType);

      // Merge and deduplicate results
      return this.mergeSignals(keywordSignals, aiSignals);
    } catch (error) {
      logger.error({ error }, 'AI detection failed, using keyword-based results');
      return keywordSignals;
    }
  }

  /**
   * Detect signals using keyword matching (fast, no AI required)
   */
  detectByKeywords(content: string, sourceType: SignalSourceType): Signal[] {
    const signals: Signal[] = [];
    const contentLower = content.toLowerCase();

    for (const [category, keywords] of Object.entries(DISTRESS_KEYWORDS)) {
      const matches: string[] = [];
      let score = 0;

      for (const keyword of keywords) {
        if (contentLower.includes(keyword)) {
          matches.push(keyword);
          score += 15; // Each keyword match adds to score
        }
      }

      if (matches.length > 0) {
        const finalScore = Math.min(score, 100);
        signals.push({
          id: this.generateSignalId(category, content),
          sourceType,
          sourceUrl: '',
          companyName: this.extractCompanyName(content),
          signalCategory: category as SignalCategory,
          signalScore: finalScore,
          evidence: matches.map((m) => `Keyword detected: "${m}"`),
          rawContent: content.slice(0, 500),
          detectedAt: new Date(),
          metadata: {
            detectionMethod: 'keyword',
          },
        });
      }
    }

    return signals;
  }

  /**
   * Detect signals using AI analysis
   */
  private async detectByAI(content: string, sourceType: SignalSourceType): Promise<Signal[]> {
    const prompt = DISTRESS_DETECTION_PROMPT.replace('{{content}}', content.slice(0, 4000)).replace(
      '{{sourceType}}',
      sourceType
    );

    try {
      const { object } = await generateObject({
        model: this.openrouter('anthropic/claude-3-5-sonnet-20241022'),
        schema: DistressDetectionSchema,
        prompt,
        temperature: 0.2,
      });

      if (!object.isFleetRelated) {
        return [];
      }

      return object.signals.map((signal) => ({
        id: this.generateSignalId(signal.category, content),
        sourceType,
        sourceUrl: '',
        companyName: object.companyName || this.extractCompanyName(content),
        signalCategory: signal.category as SignalCategory,
        signalScore: signal.score,
        evidence: signal.evidence,
        rawContent: content.slice(0, 500),
        detectedAt: new Date(),
        metadata: {
          detectionMethod: 'ai',
          confidence: signal.confidence,
          overallDistress: object.overallDistressScore,
          primarySignal: object.primarySignal,
          summary: object.summary,
        },
      }));
    } catch (error) {
      logger.error({ error }, 'AI distress detection failed');
      throw error;
    }
  }

  /**
   * Detect specific signal category
   */
  async detectCategory(content: string, category: SignalCategory): Promise<DetectorResult> {
    const contentLower = content.toLowerCase();
    const keywords = DISTRESS_KEYWORDS[category] || [];

    const matches: string[] = [];
    for (const keyword of keywords) {
      if (contentLower.includes(keyword)) {
        matches.push(keyword);
      }
    }

    const score = Math.min(matches.length * 20, 100);
    const confidence = matches.length > 3 ? 0.9 : matches.length > 1 ? 0.7 : 0.5;

    return {
      category,
      score,
      confidence,
      evidence: matches.map((m) => `Found "${m}" in content`),
    };
  }

  /**
   * Detect manual admin pain points
   */
  async detectManualAdminPain(content: string): Promise<DetectorResult> {
    return this.detectCategory(content, SignalCategory.MANUAL_ADMIN);
  }

  /**
   * Detect theft/fraud risk indicators
   */
  async detectTheftFraudRisk(content: string): Promise<DetectorResult> {
    return this.detectCategory(content, SignalCategory.THEFT_FRAUD);
  }

  /**
   * Detect maintenance issues
   */
  async detectMaintenanceIssues(content: string): Promise<DetectorResult> {
    return this.detectCategory(content, SignalCategory.REACTIVE_MAINTENANCE);
  }

  /**
   * Detect legacy tech usage
   */
  async detectLegacyTech(content: string): Promise<DetectorResult> {
    return this.detectCategory(content, SignalCategory.LEGACY_TECH);
  }

  /**
   * Detect regulatory friction
   */
  async detectRegulatoryFriction(content: string): Promise<DetectorResult> {
    return this.detectCategory(content, SignalCategory.REGULATORY_FRICTION);
  }

  /**
   * Get overall distress score from multiple signals
   */
  calculateOverallDistress(signals: Signal[]): number {
    if (signals.length === 0) return 0;

    // Weighted average with higher weight for critical categories
    const weights: Record<SignalCategory, number> = {
      [SignalCategory.THEFT_FRAUD]: 1.5,
      [SignalCategory.MANUAL_ADMIN]: 1.3,
      [SignalCategory.REACTIVE_MAINTENANCE]: 1.2,
      [SignalCategory.LEGACY_TECH]: 1.1,
      [SignalCategory.REGULATORY_FRICTION]: 1.0,
      [SignalCategory.EXPANSION]: 0.8, // Opportunity, not distress
      [SignalCategory.FINANCIAL_DISTRESS]: 1.4,
      [SignalCategory.LEADERSHIP_CHANGE]: 0.9,
      [SignalCategory.HIRING_SURGE]: 0.7,
      [SignalCategory.DOWNSIZING]: 1.3,
    };

    let totalWeight = 0;
    let weightedSum = 0;

    for (const signal of signals) {
      const weight = weights[signal.signalCategory] || 1;
      weightedSum += signal.signalScore * weight;
      totalWeight += weight;
    }

    return Math.round(weightedSum / totalWeight);
  }

  // Private helper methods

  private generateSignalId(category: string, content: string): string {
    const hash = content.slice(0, 50).replace(/[^a-zA-Z0-9]/g, '').slice(0, 10);
    return `sig-${category.toLowerCase()}-${hash}-${Date.now()}`;
  }

  private extractCompanyName(content: string): string {
    // Try to extract company name from content
    const patterns = [
      /(?:at|for|with|company[:\s]+)([A-Z][a-zA-Z\s&]+(?:Ltd|Limited|Plc|Nigeria)?)/,
      /([A-Z][a-zA-Z\s&]+(?:Logistics|Haulage|Transport|Fleet))/,
    ];

    for (const pattern of patterns) {
      const match = content.match(pattern);
      if (match) {
        return match[1].trim();
      }
    }

    return 'Unknown Company';
  }

  private mergeSignals(keywordSignals: Signal[], aiSignals: Signal[]): Signal[] {
    const merged: Signal[] = [];
    const seen = new Set<string>();

    // Prefer AI signals as they have more context
    for (const signal of aiSignals) {
      const key = `${signal.companyName}-${signal.signalCategory}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(signal);
      }
    }

    // Add keyword signals that weren't detected by AI
    for (const signal of keywordSignals) {
      const key = `${signal.companyName}-${signal.signalCategory}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(signal);
      }
    }

    return merged;
  }
}

/**
 * Singleton instance
 */
export const distressDetector = new DistressDetector();
