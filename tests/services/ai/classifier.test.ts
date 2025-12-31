import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ClassifierService } from '../../../src/services/ai/classifier';
import { sampleJobPosts, sampleClassificationResults } from '../../fixtures';
import { JobBoardSource } from '../../../src/types/signals';

// Mock the AI SDK
vi.mock('ai', () => ({
  generateObject: vi.fn(),
}));

// Mock the AI config
vi.mock('../../../src/config/ai', () => ({
  getGroqProvider: vi.fn(() => vi.fn()),
  getOpenRouterProvider: vi.fn(() => vi.fn()),
}));

// Mock model selector
vi.mock('../../../src/services/ai/modelSelector', () => ({
  modelSelector: {
    getConfig: vi.fn(() => ({
      provider: 'groq',
      model: 'llama-3.2-3b-instruct',
      temperature: 0.1,
      maxTokens: 1000,
    })),
    isModelAvailable: vi.fn(() => true),
  },
}));

describe('ClassifierService', () => {
  let classifier: ClassifierService;

  beforeEach(() => {
    classifier = new ClassifierService();
    vi.clearAllMocks();
  });

  describe('classifyJobPost', () => {
    it('should classify fleet-related job post with high distress signals', async () => {
      const { generateObject } = await import('ai');
      (generateObject as ReturnType<typeof vi.fn>).mockResolvedValue({
        object: sampleClassificationResults.highDistress,
      });

      const result = await classifier.classifyJobPost(sampleJobPosts.fleetRelated);

      expect(result.is_fleet_related).toBe(true);
      expect(result.total_score).toBeGreaterThan(70);
      expect(result.primary_signal).toBe('THEFT_FRAUD');
      expect(result.evidence.length).toBeGreaterThan(0);
    });

    it('should identify non-fleet-related job posts', async () => {
      const { generateObject } = await import('ai');
      (generateObject as ReturnType<typeof vi.fn>).mockResolvedValue({
        object: sampleClassificationResults.notFleet,
      });

      const result = await classifier.classifyJobPost(sampleJobPosts.notFleetRelated);

      expect(result.is_fleet_related).toBe(false);
      expect(result.total_score).toBe(0);
    });

    it('should detect multiple distress categories', async () => {
      const { generateObject } = await import('ai');
      (generateObject as ReturnType<typeof vi.fn>).mockResolvedValue({
        object: sampleClassificationResults.highDistress,
      });

      const result = await classifier.classifyJobPost(sampleJobPosts.fleetRelated);

      expect(result.distress_scores.manual_admin).toBeGreaterThan(0);
      expect(result.distress_scores.theft_fraud).toBeGreaterThan(0);
      expect(result.distress_scores.reactive_maintenance).toBeGreaterThan(0);
    });

    it('should extract company name from job post', async () => {
      const { generateObject } = await import('ai');
      (generateObject as ReturnType<typeof vi.fn>).mockResolvedValue({
        object: sampleClassificationResults.highDistress,
      });

      const result = await classifier.classifyJobPost(sampleJobPosts.fleetRelated);

      expect(result.company_name).toBe('ABC Haulage Nigeria Ltd');
    });

    it('should provide confidence score', async () => {
      const { generateObject } = await import('ai');
      (generateObject as ReturnType<typeof vi.fn>).mockResolvedValue({
        object: sampleClassificationResults.highDistress,
      });

      const result = await classifier.classifyJobPost(sampleJobPosts.fleetRelated);

      expect(result.confidence).toBeGreaterThanOrEqual(0);
      expect(result.confidence).toBeLessThanOrEqual(100);
    });

    it('should handle AI errors gracefully', async () => {
      const { generateObject } = await import('ai');
      (generateObject as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('AI service unavailable'));

      await expect(classifier.classifyJobPost(sampleJobPosts.fleetRelated)).rejects.toThrow(
        'AI service unavailable'
      );
    });
  });

  describe('isFleetRelated (quick check)', () => {
    it('should identify fleet-related posts by keywords', () => {
      const result = classifier.isFleetRelatedQuickCheck(sampleJobPosts.fleetRelated.description);
      expect(result).toBe(true);
    });

    it('should reject non-fleet-related posts', () => {
      const result = classifier.isFleetRelatedQuickCheck(sampleJobPosts.notFleetRelated.description);
      expect(result).toBe(false);
    });

    it('should detect logistics keywords', () => {
      const text = 'We need a logistics coordinator for our transport operations';
      const result = classifier.isFleetRelatedQuickCheck(text);
      expect(result).toBe(true);
    });

    it('should detect fleet management keywords', () => {
      const text = 'Fleet manager needed for vehicle maintenance oversight';
      const result = classifier.isFleetRelatedQuickCheck(text);
      expect(result).toBe(true);
    });

    it('should detect driver-related keywords', () => {
      const text = 'Hiring drivers for delivery operations across Lagos';
      const result = classifier.isFleetRelatedQuickCheck(text);
      expect(result).toBe(true);
    });
  });

  describe('extractDistressKeywords', () => {
    it('should extract manual admin distress keywords', () => {
      const text = 'Must be proficient in Excel for daily reporting and logbook management';
      const keywords = classifier.extractDistressKeywords(text);

      expect(keywords).toContain('Excel');
      expect(keywords).toContain('reporting');
      expect(keywords).toContain('logbook');
    });

    it('should extract theft/fraud related keywords', () => {
      const text = 'Experience with fuel audit and short landing investigation required';
      const keywords = classifier.extractDistressKeywords(text);

      expect(keywords).toContain('fuel audit');
      expect(keywords).toContain('short landing');
    });

    it('should extract maintenance related keywords', () => {
      const text = 'Coordinate breakdown recovery and spare parts sourcing';
      const keywords = classifier.extractDistressKeywords(text);

      expect(keywords).toContain('breakdown');
      expect(keywords).toContain('spare parts');
    });

    it('should extract legacy tech keywords', () => {
      const text = 'Experience with Tramigo tracking systems and SMS reporting';
      const keywords = classifier.extractDistressKeywords(text);

      expect(keywords).toContain('Tramigo');
    });

    it('should return empty array for no matches', () => {
      const text = 'Looking for a software developer with React experience';
      const keywords = classifier.extractDistressKeywords(text);

      expect(keywords).toHaveLength(0);
    });
  });

  describe('batch classification', () => {
    it('should classify multiple job posts', async () => {
      const { generateObject } = await import('ai');
      (generateObject as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({ object: sampleClassificationResults.highDistress })
        .mockResolvedValueOnce({ object: sampleClassificationResults.notFleet });

      const posts = [sampleJobPosts.fleetRelated, sampleJobPosts.notFleetRelated];
      const results = await classifier.classifyBatch(posts);

      expect(results).toHaveLength(2);
      expect(results[0].is_fleet_related).toBe(true);
      expect(results[1].is_fleet_related).toBe(false);
    });

    it('should handle partial failures in batch', async () => {
      const { generateObject } = await import('ai');
      (generateObject as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({ object: sampleClassificationResults.highDistress })
        .mockRejectedValueOnce(new Error('API error'));

      const posts = [sampleJobPosts.fleetRelated, sampleJobPosts.notFleetRelated];
      const results = await classifier.classifyBatchWithErrors(posts);

      expect(results.successful).toHaveLength(1);
      expect(results.failed).toHaveLength(1);
    });
  });
});
