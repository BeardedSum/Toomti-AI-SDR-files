import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ResearcherService } from '../../../src/services/ai/researcher';
import { TEST_COMPANY_IDS, sampleCompanyResearch, mockAIResponses } from '../../fixtures';

// Mock the AI SDK
vi.mock('ai', () => ({
  generateText: vi.fn(),
}));

// Mock Redis cache
vi.mock('../../../src/config/redis', () => ({
  cacheGet: vi.fn(),
  cacheSet: vi.fn(),
  cacheDelete: vi.fn(),
}));

// Mock AI config
vi.mock('../../../src/config/ai', () => ({
  getOpenRouterProvider: vi.fn(() => vi.fn()),
}));

// Mock model selector
vi.mock('../../../src/services/ai/modelSelector', () => ({
  modelSelector: {
    getConfig: vi.fn(() => ({
      provider: 'openrouter',
      model: 'anthropic/claude-3-5-sonnet-20241022',
      temperature: 0.3,
      maxTokens: 4000,
    })),
    isModelAvailable: vi.fn(() => true),
  },
}));

describe('ResearcherService', () => {
  let researcher: ResearcherService;

  beforeEach(() => {
    researcher = new ResearcherService();
    vi.clearAllMocks();
  });

  describe('generateResearch', () => {
    it('should generate company research', async () => {
      const { generateText } = await import('ai');
      (generateText as ReturnType<typeof vi.fn>).mockResolvedValue({
        text: JSON.stringify(mockAIResponses.research),
        usage: { totalTokens: 1500 },
      });

      const { cacheGet, cacheSet } = await import('../../../src/config/redis');
      (cacheGet as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const result = await researcher.generateResearch({
        companyId: TEST_COMPANY_IDS.highPriority,
        companyName: 'ABC Haulage Nigeria Ltd',
      });

      expect(result.researchBrief).toBeDefined();
      expect(result.pitchAngle).toBeDefined();
      expect(cacheSet).toHaveBeenCalled();
    });

    it('should return cached research if available', async () => {
      const { cacheGet } = await import('../../../src/config/redis');
      (cacheGet as ReturnType<typeof vi.fn>).mockResolvedValue(
        JSON.stringify(sampleCompanyResearch)
      );

      const result = await researcher.generateResearch({
        companyId: TEST_COMPANY_IDS.highPriority,
        companyName: 'ABC Haulage Nigeria Ltd',
      });

      expect(result.researchBrief).toBe(sampleCompanyResearch.researchBrief);
      // Should not call AI if cached
      const { generateText } = await import('ai');
      expect(generateText).not.toHaveBeenCalled();
    });

    it('should include known signals in research prompt', async () => {
      const { generateText } = await import('ai');
      (generateText as ReturnType<typeof vi.fn>).mockResolvedValue({
        text: JSON.stringify(mockAIResponses.research),
        usage: { totalTokens: 1500 },
      });

      const { cacheGet } = await import('../../../src/config/redis');
      (cacheGet as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      await researcher.generateResearch({
        companyId: TEST_COMPANY_IDS.highPriority,
        companyName: 'ABC Haulage Nigeria Ltd',
        knownSignals: ['Fuel theft concerns', 'Manual Excel reporting'],
      });

      expect(generateText).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: expect.stringContaining('Fuel theft concerns'),
        })
      );
    });

    it('should use website URL if provided', async () => {
      const { generateText } = await import('ai');
      (generateText as ReturnType<typeof vi.fn>).mockResolvedValue({
        text: JSON.stringify(mockAIResponses.research),
        usage: { totalTokens: 1500 },
      });

      const { cacheGet } = await import('../../../src/config/redis');
      (cacheGet as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      await researcher.generateResearch({
        companyId: TEST_COMPANY_IDS.highPriority,
        companyName: 'ABC Haulage Nigeria Ltd',
        website: 'https://abchaulage.com.ng',
      });

      expect(generateText).toHaveBeenCalledWith(
        expect.objectContaining({
          prompt: expect.stringContaining('abchaulage.com.ng'),
        })
      );
    });

    it('should handle AI errors gracefully', async () => {
      const { generateText } = await import('ai');
      (generateText as ReturnType<typeof vi.fn>).mockRejectedValue(
        new Error('AI service unavailable')
      );

      const { cacheGet } = await import('../../../src/config/redis');
      (cacheGet as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      await expect(
        researcher.generateResearch({
          companyId: TEST_COMPANY_IDS.highPriority,
          companyName: 'ABC Haulage Nigeria Ltd',
        })
      ).rejects.toThrow('AI service unavailable');
    });

    it('should track token usage', async () => {
      const { generateText } = await import('ai');
      (generateText as ReturnType<typeof vi.fn>).mockResolvedValue({
        text: JSON.stringify(mockAIResponses.research),
        usage: { totalTokens: 2000 },
      });

      const { cacheGet } = await import('../../../src/config/redis');
      (cacheGet as ReturnType<typeof vi.fn>).mockResolvedValue(null);

      const result = await researcher.generateResearch({
        companyId: TEST_COMPANY_IDS.highPriority,
        companyName: 'ABC Haulage Nigeria Ltd',
      });

      expect(result.tokensUsed).toBe(2000);
    });
  });

  describe('refreshResearch', () => {
    it('should invalidate cache and regenerate', async () => {
      const { cacheDelete, cacheGet, cacheSet } = await import('../../../src/config/redis');
      (cacheDelete as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);
      (cacheGet as ReturnType<typeof vi.fn>).mockResolvedValue(null);
      (cacheSet as ReturnType<typeof vi.fn>).mockResolvedValue(undefined);

      const { generateText } = await import('ai');
      (generateText as ReturnType<typeof vi.fn>).mockResolvedValue({
        text: JSON.stringify(mockAIResponses.research),
        usage: { totalTokens: 1500 },
      });

      await researcher.refreshResearch({
        companyId: TEST_COMPANY_IDS.highPriority,
        companyName: 'ABC Haulage Nigeria Ltd',
      });

      expect(cacheDelete).toHaveBeenCalled();
      expect(generateText).toHaveBeenCalled();
    });
  });

  describe('extractDecisionMakers', () => {
    it('should extract decision makers from research', () => {
      const rawResearch = `
        Key contacts:
        - Chukwu Emeka (Fleet Manager) - manages day-to-day operations
        - Adebayo Ojo (Operations Director) - strategic decisions
      `;

      const decisionMakers = researcher.extractDecisionMakers(rawResearch);

      expect(decisionMakers).toHaveLength(2);
      expect(decisionMakers[0].name).toBe('Chukwu Emeka');
      expect(decisionMakers[0].title).toBe('Fleet Manager');
    });

    it('should handle no decision makers found', () => {
      const rawResearch = 'Company operates in Lagos with 50 vehicles.';
      const decisionMakers = researcher.extractDecisionMakers(rawResearch);

      expect(decisionMakers).toHaveLength(0);
    });
  });

  describe('buildPitchAngle', () => {
    it('should build pitch angle based on primary signal', () => {
      const pitch = researcher.buildPitchAngle('THEFT_FRAUD', 'ABC Haulage');

      expect(pitch).toContain('fuel');
      expect(pitch.toLowerCase()).toContain('theft');
    });

    it('should handle manual admin signal', () => {
      const pitch = researcher.buildPitchAngle('MANUAL_ADMIN', 'ABC Haulage');

      expect(pitch.toLowerCase()).toMatch(/automat|manual|excel|report/);
    });

    it('should handle reactive maintenance signal', () => {
      const pitch = researcher.buildPitchAngle('REACTIVE_MAINTENANCE', 'ABC Haulage');

      expect(pitch.toLowerCase()).toMatch(/maintenance|breakdown|preventive/);
    });
  });
});
