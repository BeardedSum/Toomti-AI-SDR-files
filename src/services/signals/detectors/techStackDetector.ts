/**
 * Tech Stack Detector
 *
 * Detects technology footprint from company content.
 * Identifies telematics systems, tracking solutions, and management software.
 */

import { logger } from '@/utils/logger';

/**
 * Known technology systems and their indicators
 */
export interface TechSystem {
  name: string;
  category: TechCategory;
  keywords: string[];
  isLegacy: boolean;
  isCompetitor: boolean;
}

export enum TechCategory {
  TELEMATICS = 'TELEMATICS',
  GPS_TRACKING = 'GPS_TRACKING',
  FLEET_MANAGEMENT = 'FLEET_MANAGEMENT',
  ERP = 'ERP',
  FUEL_MANAGEMENT = 'FUEL_MANAGEMENT',
  MAINTENANCE = 'MAINTENANCE',
  DISPATCH = 'DISPATCH',
  MANUAL = 'MANUAL',
}

/**
 * Tech detection result
 */
export interface TechDetectionResult {
  detectedSystems: DetectedSystem[];
  techMaturity: 'none' | 'basic' | 'intermediate' | 'advanced';
  hasTelematics: boolean;
  hasLegacyTech: boolean;
  hasCompetitor: boolean;
  recommendations: string[];
}

export interface DetectedSystem {
  name: string;
  category: TechCategory;
  confidence: number;
  evidence: string;
  isLegacy: boolean;
  isCompetitor: boolean;
}

/**
 * Known tech systems database
 */
const KNOWN_SYSTEMS: TechSystem[] = [
  // Legacy telematics
  {
    name: 'Tramigo',
    category: TechCategory.TELEMATICS,
    keywords: ['tramigo', 'tramigocloud'],
    isLegacy: true,
    isCompetitor: false,
  },
  // Modern telematics competitors
  {
    name: 'Cartrack',
    category: TechCategory.TELEMATICS,
    keywords: ['cartrack', 'car track'],
    isLegacy: false,
    isCompetitor: true,
  },
  {
    name: 'Fleet Complete',
    category: TechCategory.TELEMATICS,
    keywords: ['fleet complete', 'fleetcomplete'],
    isLegacy: false,
    isCompetitor: true,
  },
  {
    name: 'Samsara',
    category: TechCategory.TELEMATICS,
    keywords: ['samsara'],
    isLegacy: false,
    isCompetitor: true,
  },
  {
    name: 'Geotab',
    category: TechCategory.TELEMATICS,
    keywords: ['geotab', 'go9'],
    isLegacy: false,
    isCompetitor: true,
  },
  {
    name: 'Verizon Connect',
    category: TechCategory.TELEMATICS,
    keywords: ['verizon connect', 'networkfleet'],
    isLegacy: false,
    isCompetitor: true,
  },
  // GPS-only solutions
  {
    name: 'Basic GPS Tracker',
    category: TechCategory.GPS_TRACKING,
    keywords: ['gps tracker', 'gps tracking only', 'basic gps', 'gps device'],
    isLegacy: true,
    isCompetitor: false,
  },
  {
    name: 'Vehicle Tracker',
    category: TechCategory.GPS_TRACKING,
    keywords: ['vehicle tracker', 'car tracker', 'location tracking'],
    isLegacy: true,
    isCompetitor: false,
  },
  // ERP systems
  {
    name: 'SAP',
    category: TechCategory.ERP,
    keywords: ['sap', 'sap logistics', 'sap tm', 'sap transportation'],
    isLegacy: false,
    isCompetitor: false,
  },
  {
    name: 'Oracle',
    category: TechCategory.ERP,
    keywords: ['oracle', 'oracle logistics', 'oracle transportation'],
    isLegacy: false,
    isCompetitor: false,
  },
  {
    name: 'Odoo',
    category: TechCategory.ERP,
    keywords: ['odoo', 'odoo fleet'],
    isLegacy: false,
    isCompetitor: false,
  },
  // Manual systems
  {
    name: 'Excel/Spreadsheet',
    category: TechCategory.MANUAL,
    keywords: ['excel', 'spreadsheet', 'google sheets', 'microsoft excel'],
    isLegacy: true,
    isCompetitor: false,
  },
  {
    name: 'Paper-based',
    category: TechCategory.MANUAL,
    keywords: ['paper', 'paper-based', 'logbook', 'manual records', 'handwritten'],
    isLegacy: true,
    isCompetitor: false,
  },
  {
    name: 'WhatsApp Coordination',
    category: TechCategory.DISPATCH,
    keywords: ['whatsapp group', 'whatsapp coordination', 'whatsapp for dispatch'],
    isLegacy: true,
    isCompetitor: false,
  },
  // Fuel management
  {
    name: 'Fuel Cards',
    category: TechCategory.FUEL_MANAGEMENT,
    keywords: ['fuel card', 'conoil card', 'total card', 'oando card'],
    isLegacy: false,
    isCompetitor: false,
  },
];

/**
 * Tech Stack Detector Class
 */
export class TechStackDetector {
  /**
   * Detect tech stack from content
   */
  detect(content: string): TechDetectionResult {
    logger.info({ contentLength: content.length }, 'TechStackDetector.detect');

    const contentLower = content.toLowerCase();
    const detectedSystems: DetectedSystem[] = [];

    // Check each known system
    for (const system of KNOWN_SYSTEMS) {
      for (const keyword of system.keywords) {
        if (contentLower.includes(keyword)) {
          // Find the context around the keyword for evidence
          const index = contentLower.indexOf(keyword);
          const start = Math.max(0, index - 50);
          const end = Math.min(content.length, index + keyword.length + 50);
          const context = content.slice(start, end).trim();

          detectedSystems.push({
            name: system.name,
            category: system.category,
            confidence: this.calculateConfidence(contentLower, system.keywords),
            evidence: context,
            isLegacy: system.isLegacy,
            isCompetitor: system.isCompetitor,
          });
          break; // Found this system, move to next
        }
      }
    }

    // Calculate tech maturity
    const techMaturity = this.assessTechMaturity(detectedSystems);

    // Check for specific indicators
    const hasTelematics = detectedSystems.some((s) => s.category === TechCategory.TELEMATICS);
    const hasLegacyTech = detectedSystems.some((s) => s.isLegacy);
    const hasCompetitor = detectedSystems.some((s) => s.isCompetitor);

    // Generate recommendations
    const recommendations = this.generateRecommendations(detectedSystems, techMaturity);

    return {
      detectedSystems,
      techMaturity,
      hasTelematics,
      hasLegacyTech,
      hasCompetitor,
      recommendations,
    };
  }

  /**
   * Detect specific telematics usage
   */
  detectTelematics(content: string): DetectedSystem[] {
    const result = this.detect(content);
    return result.detectedSystems.filter(
      (s) => s.category === TechCategory.TELEMATICS || s.category === TechCategory.GPS_TRACKING
    );
  }

  /**
   * Check if using legacy tech
   */
  isUsingLegacyTech(content: string): boolean {
    const result = this.detect(content);
    return result.hasLegacyTech;
  }

  /**
   * Check if using competitor solution
   */
  isUsingCompetitor(content: string): boolean {
    const result = this.detect(content);
    return result.hasCompetitor;
  }

  /**
   * Get tech upgrade opportunity score
   */
  getUpgradeOpportunityScore(content: string): number {
    const result = this.detect(content);

    let score = 0;

    // Legacy tech = high opportunity
    if (result.hasLegacyTech) score += 40;

    // Manual processes = high opportunity
    const hasManual = result.detectedSystems.some((s) => s.category === TechCategory.MANUAL);
    if (hasManual) score += 30;

    // No telematics = opportunity
    if (!result.hasTelematics) score += 20;

    // Basic GPS only = opportunity
    const gpsOnly = result.detectedSystems.some(
      (s) => s.category === TechCategory.GPS_TRACKING && !result.hasTelematics
    );
    if (gpsOnly) score += 15;

    // Already has competitor = harder sell
    if (result.hasCompetitor) score -= 20;

    return Math.max(0, Math.min(100, score));
  }

  // Private helper methods

  private calculateConfidence(content: string, keywords: string[]): number {
    let matches = 0;
    for (const keyword of keywords) {
      if (content.includes(keyword)) matches++;
    }
    return Math.min(0.5 + matches * 0.2, 1);
  }

  private assessTechMaturity(
    systems: DetectedSystem[]
  ): 'none' | 'basic' | 'intermediate' | 'advanced' {
    if (systems.length === 0) return 'none';

    const hasTelematics = systems.some((s) => s.category === TechCategory.TELEMATICS);
    const hasERP = systems.some((s) => s.category === TechCategory.ERP);
    const hasManual = systems.some((s) => s.category === TechCategory.MANUAL);

    if (hasTelematics && hasERP) return 'advanced';
    if (hasTelematics || hasERP) return 'intermediate';
    if (hasManual) return 'basic';
    return 'basic';
  }

  private generateRecommendations(
    systems: DetectedSystem[],
    maturity: 'none' | 'basic' | 'intermediate' | 'advanced'
  ): string[] {
    const recommendations: string[] = [];

    if (maturity === 'none' || maturity === 'basic') {
      recommendations.push('Consider implementing telematics for real-time fleet visibility');
    }

    const hasManual = systems.some((s) => s.category === TechCategory.MANUAL);
    if (hasManual) {
      recommendations.push('Replace manual tracking with automated fleet management system');
    }

    const hasLegacyGPS = systems.some(
      (s) => s.category === TechCategory.GPS_TRACKING && s.isLegacy
    );
    if (hasLegacyGPS) {
      recommendations.push('Upgrade from basic GPS to full telematics with diagnostics');
    }

    const hasTramigo = systems.some((s) => s.name === 'Tramigo');
    if (hasTramigo) {
      recommendations.push('Migrate from Tramigo to modern telematics platform');
    }

    return recommendations;
  }
}

/**
 * Singleton instance
 */
export const techStackDetector = new TechStackDetector();
