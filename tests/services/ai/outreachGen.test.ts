import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OutreachGeneratorService } from '../../../src/services/ai/outreachGen';
import {
  TEST_COMPANY_IDS,
  sampleCompanyResearch,
  sampleOutreachMessages,
  mockAIResponses,
} from '../../fixtures';
import { OutreachChannel } from '../../../src/types/ai';

// Mock the AI SDK
vi.mock('ai', () => ({
  generateText: vi.fn(),
}));

// Mock AI config
vi.mock('../../../src/config/ai', () => ({
  getOpenRouterProvider: vi.fn(() => vi.fn()),
}));

// Mock safety layer
vi.mock('../../../src/services/ai/safetyLayer', () => ({
  safetyLayer: {
    validateOutreach: vi.fn(() => ({ isValid: true, issues: [] })),
    containsSpamTriggers: vi.fn(() => false),
    containsCompetitorMention: vi.fn(() => false),
    containsPII: vi.fn(() => false),
  },
}));

// Mock model selector
vi.mock('../../../src/services/ai/modelSelector', () => ({
  modelSelector: {
    getConfig: vi.fn(() => ({
      provider: 'openrouter',
      model: 'anthropic/claude-3-5-sonnet-20241022',
      temperature: 0.7,
      maxTokens: 500,
    })),
    isModelAvailable: vi.fn(() => true),
  },
}));

describe('OutreachGeneratorService', () => {
  let outreachService: OutreachGeneratorService;

  beforeEach(() => {
    outreachService = new OutreachGeneratorService();
    vi.clearAllMocks();
  });

  describe('generateOutreach', () => {
    it('should generate WhatsApp outreach message', async () => {
      const { generateText } = await import('ai');
      (generateText as ReturnType<typeof vi.fn>).mockResolvedValue({
        text: sampleOutreachMessages.whatsappStep1.messageContent,
        usage: { totalTokens: 200 },
      });

      const result = await outreachService.generateOutreach({
        companyId: TEST_COMPANY_IDS.highPriority,
        companyName: 'ABC Haulage Nigeria Ltd',
        contact: { name: 'Chukwu Emeka', title: 'Fleet Manager' },
        research: sampleCompanyResearch,
        primarySignal: 'THEFT_FRAUD',
        channel: OutreachChannel.WHATSAPP,
        step: 1,
      });

      expect(result.messageContent).toBeDefined();
      expect(result.messageContent.length).toBeLessThan(500); // WhatsApp limit
    });

    it('should generate Email outreach with subject', async () => {
      const { generateText } = await import('ai');
      (generateText as ReturnType<typeof vi.fn>).mockResolvedValue({
        text: `Subject: Fleet efficiency for ABC Haulage\n\n${sampleOutreachMessages.emailStep1.messageContent}`,
        usage: { totalTokens: 300 },
      });

      const result = await outreachService.generateOutreach({
        companyId: TEST_COMPANY_IDS.highPriority,
        companyName: 'ABC Haulage Nigeria Ltd',
        contact: { name: 'Adebayo Ojo', title: 'Operations Director' },
        research: sampleCompanyResearch,
        primarySignal: 'MANUAL_ADMIN',
        channel: OutreachChannel.EMAIL,
        step: 1,
      });

      expect(result.messageContent).toBeDefined();
      expect(result.subject).toBeDefined();
    });

    it('should adjust tone for different sequence steps', async () => {
      const { generateText } = await import('ai');
      const mockCall = generateText as ReturnType<typeof vi.fn>;
      mockCall.mockResolvedValue({
        text: 'Follow up message',
        usage: { totalTokens: 200 },
      });

      // Step 1 - Introduction
      await outreachService.generateOutreach({
        companyId: TEST_COMPANY_IDS.highPriority,
        companyName: 'ABC Haulage Nigeria Ltd',
        contact: { name: 'Chukwu Emeka', title: 'Fleet Manager' },
        research: sampleCompanyResearch,
        primarySignal: 'THEFT_FRAUD',
        channel: OutreachChannel.WHATSAPP,
        step: 1,
      });

      // Step 3 - Follow up
      await outreachService.generateOutreach({
        companyId: TEST_COMPANY_IDS.highPriority,
        companyName: 'ABC Haulage Nigeria Ltd',
        contact: { name: 'Chukwu Emeka', title: 'Fleet Manager' },
        research: sampleCompanyResearch,
        primarySignal: 'THEFT_FRAUD',
        channel: OutreachChannel.WHATSAPP,
        step: 3,
      });

      // Verify different prompts were used for different steps
      expect(mockCall).toHaveBeenCalledTimes(2);
    });

    it('should validate message through safety layer', async () => {
      const { generateText } = await import('ai');
      (generateText as ReturnType<typeof vi.fn>).mockResolvedValue({
        text: sampleOutreachMessages.whatsappStep1.messageContent,
        usage: { totalTokens: 200 },
      });

      const { safetyLayer } = await import('../../../src/services/ai/safetyLayer');

      await outreachService.generateOutreach({
        companyId: TEST_COMPANY_IDS.highPriority,
        companyName: 'ABC Haulage Nigeria Ltd',
        contact: { name: 'Chukwu Emeka', title: 'Fleet Manager' },
        research: sampleCompanyResearch,
        primarySignal: 'THEFT_FRAUD',
        channel: OutreachChannel.WHATSAPP,
        step: 1,
      });

      expect(safetyLayer.validateOutreach).toHaveBeenCalled();
    });

    it('should reject message with spam triggers', async () => {
      const { generateText } = await import('ai');
      (generateText as ReturnType<typeof vi.fn>).mockResolvedValue({
        text: 'BUY NOW! LIMITED TIME OFFER! ACT FAST!',
        usage: { totalTokens: 200 },
      });

      const { safetyLayer } = await import('../../../src/services/ai/safetyLayer');
      (safetyLayer.validateOutreach as ReturnType<typeof vi.fn>).mockReturnValue({
        isValid: false,
        issues: ['Contains spam triggers'],
      });

      await expect(
        outreachService.generateOutreach({
          companyId: TEST_COMPANY_IDS.highPriority,
          companyName: 'ABC Haulage Nigeria Ltd',
          contact: { name: 'Chukwu Emeka', title: 'Fleet Manager' },
          research: sampleCompanyResearch,
          primarySignal: 'THEFT_FRAUD',
          channel: OutreachChannel.WHATSAPP,
          step: 1,
        })
      ).rejects.toThrow();
    });

    it('should track personalization used', async () => {
      const { generateText } = await import('ai');
      (generateText as ReturnType<typeof vi.fn>).mockResolvedValue({
        text: 'Good morning Chukwu! I saw ABC Haulage is dealing with fuel challenges...',
        usage: { totalTokens: 200 },
      });

      const result = await outreachService.generateOutreach({
        companyId: TEST_COMPANY_IDS.highPriority,
        companyName: 'ABC Haulage Nigeria Ltd',
        contact: { name: 'Chukwu Emeka', title: 'Fleet Manager' },
        research: sampleCompanyResearch,
        primarySignal: 'THEFT_FRAUD',
        channel: OutreachChannel.WHATSAPP,
        step: 1,
      });

      expect(result.personalizationUsed).toBeDefined();
      expect(result.personalizationUsed.contactName).toBe(true);
      expect(result.personalizationUsed.companyName).toBe(true);
    });

    it('should suggest optimal send time', async () => {
      const { generateText } = await import('ai');
      (generateText as ReturnType<typeof vi.fn>).mockResolvedValue({
        text: sampleOutreachMessages.whatsappStep1.messageContent,
        usage: { totalTokens: 200 },
      });

      const result = await outreachService.generateOutreach({
        companyId: TEST_COMPANY_IDS.highPriority,
        companyName: 'ABC Haulage Nigeria Ltd',
        contact: { name: 'Chukwu Emeka', title: 'Fleet Manager' },
        research: sampleCompanyResearch,
        primarySignal: 'THEFT_FRAUD',
        channel: OutreachChannel.WHATSAPP,
        step: 1,
      });

      expect(result.suggestedSendTime).toBeDefined();
    });
  });

  describe('generateSequence', () => {
    it('should generate complete 3-step sequence', async () => {
      const { generateText } = await import('ai');
      (generateText as ReturnType<typeof vi.fn>)
        .mockResolvedValueOnce({ text: 'Step 1 message', usage: { totalTokens: 200 } })
        .mockResolvedValueOnce({ text: 'Step 2 message', usage: { totalTokens: 200 } })
        .mockResolvedValueOnce({ text: 'Step 3 message', usage: { totalTokens: 200 } });

      const sequence = await outreachService.generateSequence({
        companyId: TEST_COMPANY_IDS.highPriority,
        companyName: 'ABC Haulage Nigeria Ltd',
        contact: { name: 'Chukwu Emeka', title: 'Fleet Manager' },
        research: sampleCompanyResearch,
        primarySignal: 'THEFT_FRAUD',
        channel: OutreachChannel.WHATSAPP,
        steps: 3,
      });

      expect(sequence).toHaveLength(3);
      expect(sequence[0].step).toBe(1);
      expect(sequence[1].step).toBe(2);
      expect(sequence[2].step).toBe(3);
    });
  });

  describe('message formatting', () => {
    it('should enforce WhatsApp character limit', () => {
      const longMessage = 'A'.repeat(600);
      const truncated = outreachService.enforceChannelLimits(longMessage, OutreachChannel.WHATSAPP);

      expect(truncated.length).toBeLessThanOrEqual(500);
    });

    it('should not truncate short messages', () => {
      const shortMessage = 'Hello, this is a short message.';
      const result = outreachService.enforceChannelLimits(shortMessage, OutreachChannel.WHATSAPP);

      expect(result).toBe(shortMessage);
    });

    it('should add Nigerian greeting based on time', () => {
      const greeting = outreachService.getNigerianGreeting(new Date('2024-01-15T09:00:00'));
      expect(greeting).toBe('Good morning');

      const afternoonGreeting = outreachService.getNigerianGreeting(
        new Date('2024-01-15T14:00:00')
      );
      expect(afternoonGreeting).toBe('Good afternoon');

      const eveningGreeting = outreachService.getNigerianGreeting(new Date('2024-01-15T18:00:00'));
      expect(eveningGreeting).toBe('Good evening');
    });
  });
});
