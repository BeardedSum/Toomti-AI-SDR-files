import { z } from 'zod';
import { SPAM_TRIGGERS, COMPETITORS, SafetyValidationResult } from '@/types/ai';
import { logger } from '@/utils/logger';
import { OUTREACH_TIMING } from '@/utils/constants';

/**
 * Output validation schema for outreach messages
 */
export const OutreachOutputSchema = z.object({
  messageContent: z
    .string()
    .min(10, 'Message too short')
    .max(500, 'Message too long'),
  personalizationUsed: z.record(z.string()),
});

/**
 * Safety layer service for AI outputs
 * Validates messages for spam, competitor attacks, and compliance
 */
export class SafetyLayer {
  private static instance: SafetyLayer;

  private constructor() {}

  static getInstance(): SafetyLayer {
    if (!SafetyLayer.instance) {
      SafetyLayer.instance = new SafetyLayer();
    }
    return SafetyLayer.instance;
  }

  /**
   * Validate outreach message for safety issues
   */
  validateOutreachMessage(
    message: string,
    options: {
      maxLength?: number;
      allowEmojis?: boolean;
      step?: number;
    } = {}
  ): SafetyValidationResult {
    const issues: string[] = [];
    const { maxLength = 500, allowEmojis = true, step = 1 } = options;

    // Length check
    if (message.length > maxLength * 1.2) {
      issues.push(`Message exceeds ${maxLength} character limit (${message.length} chars)`);
    }

    if (message.length < 10) {
      issues.push('Message is too short (minimum 10 characters)');
    }

    // Spam trigger check
    const spamIssues = this.checkSpamTriggers(message);
    issues.push(...spamIssues);

    // Competitor disparagement check
    const competitorIssues = this.checkCompetitorDisparagement(message);
    issues.push(...competitorIssues);

    // Emoji check for step 1
    if (!allowEmojis && step === 1) {
      const emojiIssues = this.checkEmojis(message);
      issues.push(...emojiIssues);
    }

    // PII check
    const piiIssues = this.checkPII(message);
    issues.push(...piiIssues);

    // Aggressive language check
    const aggressiveIssues = this.checkAggressiveLanguage(message);
    issues.push(...aggressiveIssues);

    if (issues.length > 0) {
      logger.warn({ issues, messageLength: message.length }, 'Safety validation failed');
    }

    return {
      isValid: issues.length === 0,
      issues,
    };
  }

  /**
   * Check for spam trigger words
   */
  checkSpamTriggers(text: string): string[] {
    const issues: string[] = [];
    const lowerText = text.toLowerCase();

    for (const trigger of SPAM_TRIGGERS) {
      if (lowerText.includes(trigger)) {
        issues.push(`Contains spam trigger word: "${trigger}"`);
      }
    }

    return issues;
  }

  /**
   * Check for competitor disparagement
   */
  checkCompetitorDisparagement(text: string): string[] {
    const issues: string[] = [];
    const lowerText = text.toLowerCase();

    const negativePatterns = [
      'worse',
      'bad',
      'terrible',
      'avoid',
      "don't use",
      'poor',
      'unreliable',
      'failing',
      'outdated',
      'useless',
    ];

    for (const competitor of COMPETITORS) {
      // Check if competitor is mentioned
      if (!lowerText.includes(competitor)) continue;

      // Check for negative language near competitor mention
      for (const pattern of negativePatterns) {
        // Simple proximity check
        const competitorIndex = lowerText.indexOf(competitor);
        const patternIndex = lowerText.indexOf(pattern);

        if (patternIndex !== -1 && Math.abs(competitorIndex - patternIndex) < 50) {
          issues.push(`Contains potential competitor disparagement: ${competitor}`);
          break;
        }
      }
    }

    return issues;
  }

  /**
   * Check for emojis
   */
  checkEmojis(text: string): string[] {
    const issues: string[] = [];

    // Comprehensive emoji regex
    const emojiRegex =
      /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]|[\u{1F900}-\u{1F9FF}]|[\u{1FA00}-\u{1FA6F}]/gu;

    if (emojiRegex.test(text)) {
      issues.push('Message contains emojis (not allowed in this step)');
    }

    return issues;
  }

  /**
   * Check for PII (Personally Identifiable Information)
   */
  checkPII(text: string): string[] {
    const issues: string[] = [];

    // Check for email addresses
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
    if (emailRegex.test(text)) {
      issues.push('Message contains email address');
    }

    // Check for phone numbers
    const phoneRegex = /\+?[0-9]{10,14}/g;
    if (phoneRegex.test(text)) {
      issues.push('Message contains phone number');
    }

    return issues;
  }

  /**
   * Check for aggressive or pushy language
   */
  checkAggressiveLanguage(text: string): string[] {
    const issues: string[] = [];
    const lowerText = text.toLowerCase();

    const aggressivePatterns = [
      'you must',
      'you need to',
      'last chance',
      "don't miss out",
      'call now',
      'respond immediately',
      'final offer',
    ];

    for (const pattern of aggressivePatterns) {
      if (lowerText.includes(pattern)) {
        issues.push(`Contains aggressive language: "${pattern}"`);
      }
    }

    return issues;
  }

  /**
   * Check rate limits for outreach
   */
  async checkRateLimits(
    companyId: string,
    channel: string
  ): Promise<{ allowed: boolean; reason?: string }> {
    // This would typically check Redis for rate limiting
    // Simplified implementation for now
    return { allowed: true };
  }

  /**
   * Validate classification output
   */
  validateClassificationOutput(output: {
    is_fleet_related: boolean;
    total_score: number;
    confidence: number;
  }): SafetyValidationResult {
    const issues: string[] = [];

    if (typeof output.is_fleet_related !== 'boolean') {
      issues.push('is_fleet_related must be a boolean');
    }

    if (output.total_score < 0 || output.total_score > 100) {
      issues.push('total_score must be between 0 and 100');
    }

    if (output.confidence < 0 || output.confidence > 100) {
      issues.push('confidence must be between 0 and 100');
    }

    return {
      isValid: issues.length === 0,
      issues,
    };
  }

  /**
   * Sanitize AI output for storage
   */
  sanitizeForStorage(text: string): string {
    // Remove any potential XSS or injection attacks
    return text
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
      .replace(/<[^>]*>/g, '')
      .trim();
  }
}

export const safetyLayer = SafetyLayer.getInstance();
export default safetyLayer;
