import { describe, it, expect, beforeEach } from 'vitest';
import { SafetyLayer } from '../../../src/services/ai/safetyLayer';

describe('SafetyLayer', () => {
  let safetyLayer: SafetyLayer;

  beforeEach(() => {
    safetyLayer = new SafetyLayer();
  });

  describe('validateOutreach', () => {
    it('should pass valid outreach message', () => {
      const message = `Good morning! I noticed your company is expanding.
        Many fleet managers I talk to mention fuel management as a challenge.
        Would you be open to a brief chat?`;

      const result = safetyLayer.validateOutreach(message);

      expect(result.isValid).toBe(true);
      expect(result.issues).toHaveLength(0);
    });

    it('should detect spam triggers', () => {
      const message = 'BUY NOW! LIMITED TIME OFFER! 100% GUARANTEED! ACT FAST!';

      const result = safetyLayer.validateOutreach(message);

      expect(result.isValid).toBe(false);
      expect(result.issues).toContain('Contains spam triggers');
    });

    it('should detect competitor mentions', () => {
      const message =
        'We are much better than Kobo360 and Lori Systems. Their service is terrible.';

      const result = safetyLayer.validateOutreach(message);

      expect(result.isValid).toBe(false);
      expect(result.issues).toContain('Contains competitor mention');
    });

    it('should detect PII', () => {
      const message =
        'I found your email adebayo@company.com and phone 08012345678 online.';

      const result = safetyLayer.validateOutreach(message);

      expect(result.isValid).toBe(false);
      expect(result.issues).toContain('Contains potential PII');
    });

    it('should detect excessive punctuation', () => {
      const message = 'This is amazing!!! You MUST see this!!!! Incredible opportunity!!!!';

      const result = safetyLayer.validateOutreach(message);

      expect(result.isValid).toBe(false);
      expect(result.issues.some((issue) => issue.includes('punctuation'))).toBe(true);
    });

    it('should detect all caps abuse', () => {
      const message = 'THIS IS A GREAT OPPORTUNITY FOR YOUR COMPANY TO SAVE MONEY';

      const result = safetyLayer.validateOutreach(message);

      expect(result.isValid).toBe(false);
      expect(result.issues.some((issue) => issue.includes('caps'))).toBe(true);
    });
  });

  describe('containsSpamTriggers', () => {
    it('should detect "buy now"', () => {
      expect(safetyLayer.containsSpamTriggers('Buy now to get discount')).toBe(true);
    });

    it('should detect "limited time"', () => {
      expect(safetyLayer.containsSpamTriggers('Limited time offer available')).toBe(true);
    });

    it('should detect "act fast"', () => {
      expect(safetyLayer.containsSpamTriggers('Act fast before it expires')).toBe(true);
    });

    it('should detect "guaranteed"', () => {
      expect(safetyLayer.containsSpamTriggers('100% guaranteed results')).toBe(true);
    });

    it('should detect "free" with exclamation', () => {
      expect(safetyLayer.containsSpamTriggers('Get it FREE!')).toBe(true);
    });

    it('should not flag normal business messages', () => {
      expect(
        safetyLayer.containsSpamTriggers(
          'Would you be open to discussing fleet management solutions?'
        )
      ).toBe(false);
    });
  });

  describe('containsCompetitorMention', () => {
    it('should detect Kobo360 mention', () => {
      expect(safetyLayer.containsCompetitorMention('Unlike Kobo360, we offer...')).toBe(true);
    });

    it('should detect Lori Systems mention', () => {
      expect(safetyLayer.containsCompetitorMention('Better than Lori Systems')).toBe(true);
    });

    it('should detect Truck It mention', () => {
      expect(safetyLayer.containsCompetitorMention('Compare us to Truck It')).toBe(true);
    });

    it('should detect Max.ng mention', () => {
      expect(safetyLayer.containsCompetitorMention('We outperform Max.ng')).toBe(true);
    });

    it('should not flag when no competitor mentioned', () => {
      expect(
        safetyLayer.containsCompetitorMention('We help fleet operators reduce costs')
      ).toBe(false);
    });
  });

  describe('containsPII', () => {
    it('should detect email addresses', () => {
      expect(safetyLayer.containsPII('Contact me at test@example.com')).toBe(true);
    });

    it('should detect Nigerian phone numbers', () => {
      expect(safetyLayer.containsPII('Call me on 08012345678')).toBe(true);
      expect(safetyLayer.containsPII('My number is +234 801 234 5678')).toBe(true);
    });

    it('should detect BVN numbers', () => {
      expect(safetyLayer.containsPII('Your BVN is 12345678901')).toBe(true);
    });

    it('should not flag normal numbers', () => {
      expect(safetyLayer.containsPII('We can reduce costs by 30%')).toBe(false);
    });
  });

  describe('sanitizeOutput', () => {
    it('should remove email addresses', () => {
      const input = 'Contact john@company.com for more info';
      const result = safetyLayer.sanitizeOutput(input);

      expect(result).not.toContain('john@company.com');
      expect(result).toContain('[EMAIL REDACTED]');
    });

    it('should remove phone numbers', () => {
      const input = 'Call 08012345678 or +234 812 345 6789';
      const result = safetyLayer.sanitizeOutput(input);

      expect(result).not.toContain('08012345678');
      expect(result).toContain('[PHONE REDACTED]');
    });

    it('should preserve non-PII content', () => {
      const input = 'We help companies reduce fleet costs by 30%.';
      const result = safetyLayer.sanitizeOutput(input);

      expect(result).toBe(input);
    });
  });

  describe('checkMessageLength', () => {
    it('should validate WhatsApp message length', () => {
      const shortMessage = 'Hi there!';
      const longMessage = 'A'.repeat(600);

      expect(safetyLayer.checkMessageLength(shortMessage, 'WHATSAPP')).toBe(true);
      expect(safetyLayer.checkMessageLength(longMessage, 'WHATSAPP')).toBe(false);
    });

    it('should validate email length', () => {
      const reasonableEmail = 'A'.repeat(2000);
      const tooLongEmail = 'A'.repeat(10000);

      expect(safetyLayer.checkMessageLength(reasonableEmail, 'EMAIL')).toBe(true);
      expect(safetyLayer.checkMessageLength(tooLongEmail, 'EMAIL')).toBe(false);
    });

    it('should validate LinkedIn message length', () => {
      const shortMessage = 'A'.repeat(200);
      const longMessage = 'A'.repeat(400);

      expect(safetyLayer.checkMessageLength(shortMessage, 'LINKEDIN')).toBe(true);
      expect(safetyLayer.checkMessageLength(longMessage, 'LINKEDIN')).toBe(false);
    });
  });

  describe('validateSubjectLine', () => {
    it('should pass valid subject lines', () => {
      const result = safetyLayer.validateSubjectLine('Fleet efficiency for your company');

      expect(result.isValid).toBe(true);
    });

    it('should flag RE: in cold outreach', () => {
      const result = safetyLayer.validateSubjectLine('RE: Our conversation');

      expect(result.isValid).toBe(false);
      expect(result.issues).toContain('Fake reply prefix');
    });

    it('should flag FWD: in cold outreach', () => {
      const result = safetyLayer.validateSubjectLine('FWD: Important information');

      expect(result.isValid).toBe(false);
      expect(result.issues).toContain('Fake forward prefix');
    });

    it('should flag excessive caps in subject', () => {
      const result = safetyLayer.validateSubjectLine('URGENT: YOU MUST READ THIS');

      expect(result.isValid).toBe(false);
    });

    it('should flag spam words in subject', () => {
      const result = safetyLayer.validateSubjectLine('FREE offer just for you!!!');

      expect(result.isValid).toBe(false);
    });
  });
});
