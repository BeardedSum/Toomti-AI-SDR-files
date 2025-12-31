import { describe, it, expect, vi, beforeEach } from 'vitest';
import { LeadScorerService } from '../../../src/services/scoring/scorer';
import { SignalCategory } from '../../../src/types/signals';
import { CompanySector, RecommendationType } from '../../../src/types/leads';
import { sampleDistressSignals, TEST_COMPANY_IDS } from '../../fixtures';

// Mock the database repository
vi.mock('../../../src/config/database', () => ({
  getRepository: vi.fn(() => ({
    find: vi.fn(),
    findOne: vi.fn(),
    create: vi.fn((data) => data),
    save: vi.fn((data) => Promise.resolve({ id: 'test-id', ...data })),
  })),
}));

describe('LeadScorerService', () => {
  let scorer: LeadScorerService;

  beforeEach(() => {
    scorer = new LeadScorerService();
    vi.clearAllMocks();
  });

  describe('calculateScore', () => {
    it('should calculate score based on weighted signals', async () => {
      const signals = [
        { category: SignalCategory.MANUAL_ADMIN, score: 80 },
        { category: SignalCategory.THEFT_FRAUD, score: 90 },
      ];

      const result = await scorer.calculateScore(signals);

      // MANUAL_ADMIN weight: 0.25, THEFT_FRAUD weight: 0.30
      // Expected: (80 * 0.25 + 90 * 0.30) / (0.25 + 0.30) = (20 + 27) / 0.55 = 85.45
      expect(result.totalScore).toBeGreaterThan(70);
      expect(result.scoreComponents.manualAdmin).toBe(80);
      expect(result.scoreComponents.theftFraud).toBe(90);
    });

    it('should assign HIGH_PRIORITY for scores >= 70', async () => {
      const signals = [
        { category: SignalCategory.THEFT_FRAUD, score: 95 },
        { category: SignalCategory.MANUAL_ADMIN, score: 85 },
      ];

      const result = await scorer.calculateScore(signals);

      expect(result.recommendation).toBe(RecommendationType.HIGH_PRIORITY);
    });

    it('should assign MEDIUM for scores 50-69', async () => {
      const signals = [
        { category: SignalCategory.MANUAL_ADMIN, score: 60 },
        { category: SignalCategory.LEGACY_TECH, score: 55 },
      ];

      const result = await scorer.calculateScore(signals);

      expect(result.recommendation).toBe(RecommendationType.MEDIUM);
    });

    it('should assign LOW for scores < 50', async () => {
      const signals = [{ category: SignalCategory.MANUAL_ADMIN, score: 30 }];

      const result = await scorer.calculateScore(signals);

      expect(result.recommendation).toBe(RecommendationType.LOW);
    });

    it('should apply sector multiplier for Oil & Gas', async () => {
      const signals = [{ category: SignalCategory.MANUAL_ADMIN, score: 50 }];

      const result = await scorer.calculateScore(signals, {
        sector: CompanySector.OIL_GAS,
      });

      expect(result.sectorMultiplier).toBe(1.2);
      // Base score 50 * 1.2 = 60
      expect(result.totalScore).toBeGreaterThanOrEqual(60);
    });

    it('should apply sector multiplier for FMCG', async () => {
      const signals = [{ category: SignalCategory.MANUAL_ADMIN, score: 50 }];

      const result = await scorer.calculateScore(signals, {
        sector: CompanySector.FMCG,
      });

      expect(result.sectorMultiplier).toBe(1.1);
    });

    it('should apply size multiplier for large fleets', async () => {
      const signals = [{ category: SignalCategory.MANUAL_ADMIN, score: 50 }];

      const result = await scorer.calculateScore(signals, {
        fleetSize: 100,
      });

      // 100+ vehicles = LARGE = 1.15 multiplier
      expect(result.sizeMultiplier).toBe(1.15);
    });

    it('should combine sector and size multipliers', async () => {
      const signals = [{ category: SignalCategory.MANUAL_ADMIN, score: 50 }];

      const result = await scorer.calculateScore(signals, {
        sector: CompanySector.OIL_GAS,
        fleetSize: 100,
      });

      // Sector: 1.2, Size: 1.15
      expect(result.sectorMultiplier).toBe(1.2);
      expect(result.sizeMultiplier).toBe(1.15);
      // Combined effect should boost the score
      expect(result.totalScore).toBeGreaterThan(50);
    });

    it('should handle empty signals array', async () => {
      const result = await scorer.calculateScore([]);

      expect(result.totalScore).toBe(0);
      expect(result.recommendation).toBe(RecommendationType.LOW);
    });

    it('should cap total score at 100', async () => {
      const signals = [
        { category: SignalCategory.THEFT_FRAUD, score: 100 },
        { category: SignalCategory.MANUAL_ADMIN, score: 100 },
        { category: SignalCategory.REACTIVE_MAINTENANCE, score: 100 },
        { category: SignalCategory.LEGACY_TECH, score: 100 },
        { category: SignalCategory.REGULATORY_FRICTION, score: 100 },
      ];

      const result = await scorer.calculateScore(signals, {
        sector: CompanySector.OIL_GAS,
        fleetSize: 200,
      });

      expect(result.totalScore).toBeLessThanOrEqual(100);
    });
  });

  describe('scoreCompany', () => {
    it('should score company by fetching signals from database', async () => {
      const mockSignals = sampleDistressSignals.filter(
        (s) => s.twentyCompanyId === TEST_COMPANY_IDS.highPriority
      );

      // Mock the repository find
      const { getRepository } = await import('../../../src/config/database');
      (getRepository as ReturnType<typeof vi.fn>).mockReturnValue({
        find: vi.fn().mockResolvedValue(mockSignals),
        findOne: vi.fn(),
        create: vi.fn((data) => data),
        save: vi.fn((data) => Promise.resolve({ id: 'test-id', ...data })),
      });

      const result = await scorer.scoreCompany(TEST_COMPANY_IDS.highPriority);

      expect(result.totalScore).toBeGreaterThan(0);
      expect(result.twentyCompanyId).toBe(TEST_COMPANY_IDS.highPriority);
    });
  });

  describe('getFleetSizeCategory', () => {
    it('should categorize fleet sizes correctly', () => {
      expect(scorer.getFleetSizeCategory(5)).toBe('SMALL');
      expect(scorer.getFleetSizeCategory(15)).toBe('SMALL');
      expect(scorer.getFleetSizeCategory(20)).toBe('MEDIUM');
      expect(scorer.getFleetSizeCategory(50)).toBe('MEDIUM');
      expect(scorer.getFleetSizeCategory(51)).toBe('LARGE');
      expect(scorer.getFleetSizeCategory(200)).toBe('ENTERPRISE');
    });
  });

  describe('getPrimarySignal', () => {
    it('should identify the highest scoring signal category', () => {
      const components = {
        manualAdmin: 60,
        theftFraud: 90,
        reactiveMaintenance: 70,
        legacyTech: 50,
        regulatoryFriction: 40,
      };

      const primary = scorer.getPrimarySignal(components);

      expect(primary).toBe(SignalCategory.THEFT_FRAUD);
    });

    it('should handle tied scores by priority', () => {
      const components = {
        manualAdmin: 80,
        theftFraud: 80,
        reactiveMaintenance: 80,
        legacyTech: 80,
        regulatoryFriction: 80,
      };

      const primary = scorer.getPrimarySignal(components);

      // Should pick based on defined priority (THEFT_FRAUD has highest weight)
      expect(primary).toBe(SignalCategory.THEFT_FRAUD);
    });
  });
});
