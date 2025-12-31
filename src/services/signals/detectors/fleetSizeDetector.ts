/**
 * Fleet Size Detector
 *
 * Estimates fleet size from content using patterns and heuristics.
 * Important for lead prioritization and ICP matching.
 */

import { logger } from '@/utils/logger';

/**
 * Fleet size estimation result
 */
export interface FleetSizeEstimate {
  estimatedSize: number | null;
  sizeRange: { min: number; max: number } | null;
  sizeCategory: FleetSizeCategory;
  confidence: number;
  evidence: string[];
  vehicleTypes: VehicleType[];
}

/**
 * Fleet size categories for ICP targeting
 */
export enum FleetSizeCategory {
  MICRO = 'MICRO', // 1-5 vehicles
  SMALL = 'SMALL', // 6-20 vehicles
  MEDIUM = 'MEDIUM', // 21-50 vehicles
  LARGE = 'LARGE', // 51-200 vehicles
  ENTERPRISE = 'ENTERPRISE', // 200+ vehicles
  UNKNOWN = 'UNKNOWN',
}

/**
 * Vehicle types
 */
export enum VehicleType {
  TRUCK = 'TRUCK',
  TRAILER = 'TRAILER',
  TANKER = 'TANKER',
  VAN = 'VAN',
  PICKUP = 'PICKUP',
  BUS = 'BUS',
  MOTORCYCLE = 'MOTORCYCLE',
  CONTAINER = 'CONTAINER',
  FLATBED = 'FLATBED',
  REFRIGERATED = 'REFRIGERATED',
}

/**
 * Fleet size patterns in text
 */
const FLEET_SIZE_PATTERNS = [
  // Exact numbers
  /(?:fleet of|operates?|manages?|owns?|has?)\s*(?:over|more than|approximately|about|around)?\s*(\d{1,4})\+?\s*(?:vehicles?|trucks?|trailers?|vans?|fleet)/gi,
  /(\d{1,4})\+?\s*(?:vehicle|truck|trailer|van|fleet)\s*(?:strong|fleet)?/gi,
  // Range patterns
  /(?:between|from)\s*(\d{1,4})\s*(?:to|and|-)\s*(\d{1,4})\s*(?:vehicles?|trucks?)/gi,
  /(\d{1,4})\s*(?:to|-)\s*(\d{1,4})\s*(?:vehicles?|trucks?)/gi,
  // Employment-based estimation
  /(?:over|more than|approximately)?\s*(\d{2,4})\s*(?:drivers?|operators?)/gi,
  // Descriptive patterns
  /(?:large|major|leading)\s*fleet\s*(?:operator|company)/gi,
  /(?:small|growing|startup)\s*(?:fleet|logistics)\s*(?:operator|company)/gi,
];

/**
 * Vehicle type patterns
 */
const VEHICLE_PATTERNS: Record<VehicleType, RegExp[]> = {
  [VehicleType.TRUCK]: [/\btrucks?\b/gi, /\blorr(?:y|ies)\b/gi],
  [VehicleType.TRAILER]: [/\btrailers?\b/gi, /\barticulated\b/gi],
  [VehicleType.TANKER]: [/\btankers?\b/gi, /\bfuel\s*trucks?\b/gi, /\bpetrol\s*tanker/gi],
  [VehicleType.VAN]: [/\bvans?\b/gi, /\bdelivery\s*vans?\b/gi],
  [VehicleType.PICKUP]: [/\bpickups?\b/gi, /\bpick-?ups?\b/gi],
  [VehicleType.BUS]: [/\bbuses?\b/gi, /\bcoaches?\b/gi],
  [VehicleType.MOTORCYCLE]: [/\bmotorcycles?\b/gi, /\b(?:motor)?bikes?\b/gi, /\bokadas?\b/gi],
  [VehicleType.CONTAINER]: [/\bcontainer\s*trucks?\b/gi, /\bcontainer\s*carriers?\b/gi],
  [VehicleType.FLATBED]: [/\bflatbed\b/gi, /\bflat\s*bed\s*trucks?\b/gi],
  [VehicleType.REFRIGERATED]: [/\brefrigerated\b/gi, /\breefer\b/gi, /\bcold\s*chain\b/gi],
};

/**
 * Fleet Size Detector Class
 */
export class FleetSizeDetector {
  /**
   * Estimate fleet size from content
   */
  estimate(content: string): FleetSizeEstimate {
    logger.info({ contentLength: content.length }, 'FleetSizeDetector.estimate');

    const contentLower = content.toLowerCase();
    const evidence: string[] = [];
    let estimatedSize: number | null = null;
    let sizeRange: { min: number; max: number } | null = null;

    // Try each pattern
    for (const pattern of FLEET_SIZE_PATTERNS) {
      pattern.lastIndex = 0; // Reset regex
      const matches = Array.from(content.matchAll(pattern));

      for (const match of matches) {
        // Extract context for evidence
        const index = match.index || 0;
        const context = content.slice(Math.max(0, index - 20), index + match[0].length + 20);
        evidence.push(context.trim());

        // Extract numbers
        if (match[2]) {
          // Range pattern
          const min = parseInt(match[1]);
          const max = parseInt(match[2]);
          if (!isNaN(min) && !isNaN(max)) {
            sizeRange = { min, max };
            estimatedSize = Math.round((min + max) / 2);
          }
        } else if (match[1]) {
          // Single number pattern
          const size = parseInt(match[1]);
          if (!isNaN(size)) {
            if (estimatedSize === null || size > estimatedSize) {
              estimatedSize = size;
            }
          }
        }
      }
    }

    // Check for descriptive patterns
    if (estimatedSize === null) {
      if (/\b(?:large|major|leading|biggest)\s*fleet/i.test(contentLower)) {
        estimatedSize = 75;
        evidence.push('Described as large/major fleet operator');
      } else if (/\b(?:small|growing|startup|new)\s*(?:fleet|logistics)/i.test(contentLower)) {
        estimatedSize = 15;
        evidence.push('Described as small/growing fleet operator');
      }
    }

    // Estimate from driver count (roughly 1.2 vehicles per driver)
    if (estimatedSize === null) {
      const driverMatch = contentLower.match(/(\d{1,4})\s*(?:drivers?|operators?)/);
      if (driverMatch) {
        const driverCount = parseInt(driverMatch[1]);
        if (!isNaN(driverCount)) {
          estimatedSize = Math.round(driverCount * 1.2);
          evidence.push(`Estimated from ${driverCount} drivers`);
        }
      }
    }

    // Detect vehicle types
    const vehicleTypes = this.detectVehicleTypes(content);

    // Determine category
    const sizeCategory = this.categorizeSize(estimatedSize);

    // Calculate confidence
    const confidence = this.calculateConfidence(estimatedSize, evidence.length);

    // Create size range if not already set
    if (estimatedSize !== null && sizeRange === null) {
      sizeRange = {
        min: Math.round(estimatedSize * 0.8),
        max: Math.round(estimatedSize * 1.2),
      };
    }

    return {
      estimatedSize,
      sizeRange,
      sizeCategory,
      confidence,
      evidence: evidence.slice(0, 5), // Limit evidence
      vehicleTypes,
    };
  }

  /**
   * Detect vehicle types mentioned in content
   */
  detectVehicleTypes(content: string): VehicleType[] {
    const types: VehicleType[] = [];

    for (const [type, patterns] of Object.entries(VEHICLE_PATTERNS)) {
      for (const pattern of patterns) {
        if (pattern.test(content)) {
          types.push(type as VehicleType);
          break;
        }
      }
    }

    return types;
  }

  /**
   * Categorize fleet size
   */
  categorizeSize(size: number | null): FleetSizeCategory {
    if (size === null) return FleetSizeCategory.UNKNOWN;
    if (size <= 5) return FleetSizeCategory.MICRO;
    if (size <= 20) return FleetSizeCategory.SMALL;
    if (size <= 50) return FleetSizeCategory.MEDIUM;
    if (size <= 200) return FleetSizeCategory.LARGE;
    return FleetSizeCategory.ENTERPRISE;
  }

  /**
   * Check if fleet size matches ICP criteria
   */
  matchesICP(content: string, minSize: number = 10, maxSize: number = 500): boolean {
    const estimate = this.estimate(content);

    if (estimate.estimatedSize === null) {
      // If unknown, check for fleet-related keywords
      return /fleet|logistics|haulage|transport/i.test(content);
    }

    return estimate.estimatedSize >= minSize && estimate.estimatedSize <= maxSize;
  }

  /**
   * Get priority score based on fleet size
   */
  getPriorityScore(content: string): number {
    const estimate = this.estimate(content);

    // Priority scoring based on ICP
    const categoryScores: Record<FleetSizeCategory, number> = {
      [FleetSizeCategory.MICRO]: 20,
      [FleetSizeCategory.SMALL]: 50,
      [FleetSizeCategory.MEDIUM]: 100, // Sweet spot
      [FleetSizeCategory.LARGE]: 90,
      [FleetSizeCategory.ENTERPRISE]: 70, // May have existing solutions
      [FleetSizeCategory.UNKNOWN]: 40,
    };

    return categoryScores[estimate.sizeCategory] * estimate.confidence;
  }

  // Private helper methods

  private calculateConfidence(size: number | null, evidenceCount: number): number {
    if (size === null) return 0.3;

    // More evidence = higher confidence
    let confidence = 0.5 + evidenceCount * 0.1;

    // Very specific numbers are more confident
    if (size > 0 && size % 10 !== 0) confidence += 0.1;

    return Math.min(confidence, 1);
  }
}

/**
 * Singleton instance
 */
export const fleetSizeDetector = new FleetSizeDetector();
