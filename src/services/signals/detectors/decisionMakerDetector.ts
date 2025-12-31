/**
 * Decision Maker Detector
 *
 * Extracts decision maker information from content.
 * Identifies key contacts and their roles for outreach prioritization.
 */

import { logger } from '@/utils/logger';

/**
 * Detected decision maker
 */
export interface DetectedDecisionMaker {
  name: string;
  title: string;
  role: DecisionMakerRole;
  email?: string;
  phone?: string;
  linkedIn?: string;
  confidence: number;
  evidence: string;
}

/**
 * Decision maker roles and their authority level
 */
export enum DecisionMakerRole {
  FINAL_AUTHORITY = 'FINAL_AUTHORITY', // CEO, MD, Owner
  BUDGET_HOLDER = 'BUDGET_HOLDER', // CFO, Finance Director
  DEPARTMENT_HEAD = 'DEPARTMENT_HEAD', // Operations Director, Fleet Director
  MANAGER = 'MANAGER', // Fleet Manager, Operations Manager
  INFLUENCER = 'INFLUENCER', // Supervisors, Team Leads
  USER = 'USER', // Drivers, Dispatchers
}

/**
 * Title patterns for role identification
 */
const TITLE_ROLE_MAPPING: { pattern: RegExp; role: DecisionMakerRole; priority: number }[] = [
  // Final authority
  { pattern: /\bceo\b/i, role: DecisionMakerRole.FINAL_AUTHORITY, priority: 100 },
  { pattern: /\bchief\s*executive\b/i, role: DecisionMakerRole.FINAL_AUTHORITY, priority: 100 },
  { pattern: /\bmanaging\s*director\b/i, role: DecisionMakerRole.FINAL_AUTHORITY, priority: 95 },
  { pattern: /\b(?:md|m\.d\.)\b/i, role: DecisionMakerRole.FINAL_AUTHORITY, priority: 95 },
  { pattern: /\bowner\b/i, role: DecisionMakerRole.FINAL_AUTHORITY, priority: 90 },
  { pattern: /\bfounder\b/i, role: DecisionMakerRole.FINAL_AUTHORITY, priority: 90 },
  { pattern: /\bproprietor\b/i, role: DecisionMakerRole.FINAL_AUTHORITY, priority: 85 },
  { pattern: /\bgeneral\s*manager\b/i, role: DecisionMakerRole.FINAL_AUTHORITY, priority: 80 },
  { pattern: /\bgm\b/i, role: DecisionMakerRole.FINAL_AUTHORITY, priority: 75 },

  // Budget holders
  { pattern: /\bcfo\b/i, role: DecisionMakerRole.BUDGET_HOLDER, priority: 85 },
  { pattern: /\bchief\s*financial\b/i, role: DecisionMakerRole.BUDGET_HOLDER, priority: 85 },
  { pattern: /\bfinance\s*director\b/i, role: DecisionMakerRole.BUDGET_HOLDER, priority: 80 },
  { pattern: /\bfinance\s*manager\b/i, role: DecisionMakerRole.BUDGET_HOLDER, priority: 70 },

  // Department heads
  { pattern: /\bcoo\b/i, role: DecisionMakerRole.DEPARTMENT_HEAD, priority: 85 },
  { pattern: /\bchief\s*operations?\b/i, role: DecisionMakerRole.DEPARTMENT_HEAD, priority: 85 },
  { pattern: /\boperations?\s*director\b/i, role: DecisionMakerRole.DEPARTMENT_HEAD, priority: 80 },
  { pattern: /\bfleet\s*director\b/i, role: DecisionMakerRole.DEPARTMENT_HEAD, priority: 80 },
  { pattern: /\blogistics?\s*director\b/i, role: DecisionMakerRole.DEPARTMENT_HEAD, priority: 80 },
  { pattern: /\btransport\s*director\b/i, role: DecisionMakerRole.DEPARTMENT_HEAD, priority: 75 },
  { pattern: /\bhead\s*of\s*(?:fleet|operations?|logistics?)\b/i, role: DecisionMakerRole.DEPARTMENT_HEAD, priority: 75 },

  // Managers
  { pattern: /\bfleet\s*manager\b/i, role: DecisionMakerRole.MANAGER, priority: 70 },
  { pattern: /\boperations?\s*manager\b/i, role: DecisionMakerRole.MANAGER, priority: 70 },
  { pattern: /\blogistics?\s*manager\b/i, role: DecisionMakerRole.MANAGER, priority: 70 },
  { pattern: /\btransport\s*manager\b/i, role: DecisionMakerRole.MANAGER, priority: 65 },
  { pattern: /\bhaulage\s*manager\b/i, role: DecisionMakerRole.MANAGER, priority: 65 },
  { pattern: /\bdispatch\s*manager\b/i, role: DecisionMakerRole.MANAGER, priority: 60 },
  { pattern: /\bmaintenance\s*manager\b/i, role: DecisionMakerRole.MANAGER, priority: 55 },

  // Influencers
  { pattern: /\bsupervisor\b/i, role: DecisionMakerRole.INFLUENCER, priority: 40 },
  { pattern: /\bteam\s*lead\b/i, role: DecisionMakerRole.INFLUENCER, priority: 40 },
  { pattern: /\bcoordinator\b/i, role: DecisionMakerRole.INFLUENCER, priority: 35 },

  // Users
  { pattern: /\bdriver\b/i, role: DecisionMakerRole.USER, priority: 20 },
  { pattern: /\bdispatcher\b/i, role: DecisionMakerRole.USER, priority: 25 },
];

/**
 * Name patterns (Nigerian context)
 */
const NAME_PATTERNS = [
  // Title + Name patterns
  /(?:mr\.?|mrs\.?|ms\.?|dr\.?|engr\.?|chief|alhaji|alhaja|barr\.?)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})/gi,
  // Name - Title patterns
  /([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\s*[-–|:]\s*([A-Z][a-z]+(?:\s+[A-Za-z]+)*)/g,
  // Name (Title) patterns
  /([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\s*\(([^)]+)\)/g,
];

/**
 * Decision Maker Detector Class
 */
export class DecisionMakerDetector {
  /**
   * Detect decision makers from content
   */
  detect(content: string): DetectedDecisionMaker[] {
    logger.info({ contentLength: content.length }, 'DecisionMakerDetector.detect');

    const decisionMakers: DetectedDecisionMaker[] = [];

    // Method 1: Look for structured name-title patterns
    const structuredResults = this.detectStructuredPatterns(content);
    decisionMakers.push(...structuredResults);

    // Method 2: Look for contact sections
    const contactResults = this.detectFromContactSection(content);
    decisionMakers.push(...contactResults);

    // Method 3: Look for signatures/bylines
    const signatureResults = this.detectFromSignatures(content);
    decisionMakers.push(...signatureResults);

    // Deduplicate
    const unique = this.deduplicateDecisionMakers(decisionMakers);

    // Sort by priority
    unique.sort((a, b) => {
      const priorityA = this.getRolePriority(a.role);
      const priorityB = this.getRolePriority(b.role);
      return priorityB - priorityA;
    });

    return unique;
  }

  /**
   * Detect decision makers from structured patterns
   */
  private detectStructuredPatterns(content: string): DetectedDecisionMaker[] {
    const results: DetectedDecisionMaker[] = [];

    for (const pattern of NAME_PATTERNS) {
      pattern.lastIndex = 0;
      const matches = Array.from(content.matchAll(pattern));

      for (const match of matches) {
        const name = match[1]?.trim();
        const possibleTitle = match[2]?.trim();

        if (!name || name.length < 3) continue;

        // Check if title matches a known role
        const role = possibleTitle ? this.identifyRole(possibleTitle) : null;

        if (role) {
          results.push({
            name,
            title: possibleTitle || 'Unknown',
            role: role.role,
            confidence: role.priority / 100,
            evidence: match[0],
          });
        }
      }
    }

    return results;
  }

  /**
   * Detect from contact/about sections
   */
  private detectFromContactSection(content: string): DetectedDecisionMaker[] {
    const results: DetectedDecisionMaker[] = [];

    // Find contact/management sections
    const sectionPatterns = [
      /(?:management\s*team|leadership|our\s*team|key\s*contacts?)[:\s]*([\s\S]{50,500}?)(?=\n\n|\n#{1,3}|$)/gi,
      /(?:contact\s*us|get\s*in\s*touch)[:\s]*([\s\S]{50,300}?)(?=\n\n|\n#{1,3}|$)/gi,
    ];

    for (const pattern of sectionPatterns) {
      pattern.lastIndex = 0;
      const matches = Array.from(content.matchAll(pattern));

      for (const match of matches) {
        const section = match[1];
        const sectionResults = this.parseContactSection(section);
        results.push(...sectionResults);
      }
    }

    return results;
  }

  /**
   * Parse a contact section for decision makers
   */
  private parseContactSection(section: string): DetectedDecisionMaker[] {
    const results: DetectedDecisionMaker[] = [];

    // Look for lines with name and title
    const lines = section.split('\n');
    for (const line of lines) {
      // Check for name - title pattern
      const match = line.match(/([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\s*[-–|:]\s*([A-Za-z\s]+)/);
      if (match) {
        const name = match[1].trim();
        const title = match[2].trim();
        const role = this.identifyRole(title);

        if (role) {
          // Extract contact info
          const email = this.extractEmail(line);
          const phone = this.extractPhone(line);

          results.push({
            name,
            title,
            role: role.role,
            email,
            phone,
            confidence: role.priority / 100,
            evidence: line.trim(),
          });
        }
      }
    }

    return results;
  }

  /**
   * Detect from signatures/bylines
   */
  private detectFromSignatures(content: string): DetectedDecisionMaker[] {
    const results: DetectedDecisionMaker[] = [];

    // Look for signature patterns
    const signaturePatterns = [
      /(?:regards|sincerely|best)[,\s]*\n*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\n*([A-Z][a-z]+(?:\s+[A-Za-z]+)*)/gi,
      /(?:posted\s*by|written\s*by|author)[:\s]*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})/gi,
    ];

    for (const pattern of signaturePatterns) {
      pattern.lastIndex = 0;
      const matches = Array.from(content.matchAll(pattern));

      for (const match of matches) {
        const name = match[1]?.trim();
        const title = match[2]?.trim();

        if (name && name.length >= 3) {
          const role = title ? this.identifyRole(title) : null;

          results.push({
            name,
            title: title || 'Unknown',
            role: role?.role || DecisionMakerRole.INFLUENCER,
            confidence: (role?.priority || 30) / 100,
            evidence: match[0],
          });
        }
      }
    }

    return results;
  }

  /**
   * Identify role from title
   */
  private identifyRole(title: string): { role: DecisionMakerRole; priority: number } | null {
    for (const mapping of TITLE_ROLE_MAPPING) {
      if (mapping.pattern.test(title)) {
        return { role: mapping.role, priority: mapping.priority };
      }
    }
    return null;
  }

  /**
   * Get priority score for a role
   */
  private getRolePriority(role: DecisionMakerRole): number {
    const priorities: Record<DecisionMakerRole, number> = {
      [DecisionMakerRole.FINAL_AUTHORITY]: 100,
      [DecisionMakerRole.BUDGET_HOLDER]: 85,
      [DecisionMakerRole.DEPARTMENT_HEAD]: 75,
      [DecisionMakerRole.MANAGER]: 60,
      [DecisionMakerRole.INFLUENCER]: 40,
      [DecisionMakerRole.USER]: 20,
    };
    return priorities[role];
  }

  /**
   * Extract email from text
   */
  private extractEmail(text: string): string | undefined {
    const match = text.match(/[\w.-]+@[\w.-]+\.\w{2,}/);
    return match ? match[0] : undefined;
  }

  /**
   * Extract phone from text
   */
  private extractPhone(text: string): string | undefined {
    const match = text.match(/(?:\+234|0)[789]\d{9}|\+234\s*[789]\d{2}\s*\d{3}\s*\d{4}/);
    return match ? match[0].replace(/\s/g, '') : undefined;
  }

  /**
   * Deduplicate decision makers by name
   */
  private deduplicateDecisionMakers(dms: DetectedDecisionMaker[]): DetectedDecisionMaker[] {
    const seen = new Map<string, DetectedDecisionMaker>();

    for (const dm of dms) {
      const key = dm.name.toLowerCase();
      const existing = seen.get(key);

      // Keep the one with higher confidence or more contact info
      if (!existing || dm.confidence > existing.confidence || (dm.email && !existing.email)) {
        seen.set(key, dm);
      }
    }

    return Array.from(seen.values());
  }

  /**
   * Check if decision maker is high priority for outreach
   */
  isHighPriority(dm: DetectedDecisionMaker): boolean {
    return (
      dm.role === DecisionMakerRole.FINAL_AUTHORITY ||
      dm.role === DecisionMakerRole.DEPARTMENT_HEAD ||
      dm.role === DecisionMakerRole.MANAGER
    );
  }

  /**
   * Get outreach priority score
   */
  getOutreachPriority(dm: DetectedDecisionMaker): number {
    const basePriority = this.getRolePriority(dm.role);
    let bonus = 0;

    // Bonus for contact info
    if (dm.email) bonus += 10;
    if (dm.phone) bonus += 10;
    if (dm.linkedIn) bonus += 5;

    return Math.min(100, basePriority * dm.confidence + bonus);
  }
}

/**
 * Singleton instance
 */
export const decisionMakerDetector = new DecisionMakerDetector();
