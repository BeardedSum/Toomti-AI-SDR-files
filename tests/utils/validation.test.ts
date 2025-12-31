import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  validateOrThrow,
  safeValidate,
  CommonSchemas,
} from '../../src/utils/validation';
import { ValidationError } from '../../src/utils/errors';

describe('Validation Utils', () => {
  describe('validateOrThrow', () => {
    const schema = z.object({
      name: z.string().min(1),
      age: z.number().positive(),
    });

    it('should return data for valid input', () => {
      const input = { name: 'John', age: 30 };
      const result = validateOrThrow(schema, input);

      expect(result).toEqual(input);
    });

    it('should throw ValidationError for invalid input', () => {
      const input = { name: '', age: -5 };

      expect(() => validateOrThrow(schema, input)).toThrow(ValidationError);
    });

    it('should include field errors in ValidationError', () => {
      const input = { name: '', age: -5 };

      try {
        validateOrThrow(schema, input);
      } catch (error) {
        expect(error).toBeInstanceOf(ValidationError);
        expect((error as ValidationError).details).toBeDefined();
      }
    });
  });

  describe('safeValidate', () => {
    const schema = z.object({
      email: z.string().email(),
    });

    it('should return success result for valid input', () => {
      const input = { email: 'test@example.com' };
      const result = safeValidate(schema, input);

      expect(result.success).toBe(true);
      expect(result.data).toEqual(input);
    });

    it('should return error result for invalid input', () => {
      const input = { email: 'invalid-email' };
      const result = safeValidate(schema, input);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('CommonSchemas', () => {
    describe('uuid', () => {
      it('should validate correct UUIDs', () => {
        const validUuid = 'c1000000-0000-0000-0000-000000000001';
        const result = CommonSchemas.uuid.safeParse(validUuid);

        expect(result.success).toBe(true);
      });

      it('should reject invalid UUIDs', () => {
        const invalidUuid = 'not-a-uuid';
        const result = CommonSchemas.uuid.safeParse(invalidUuid);

        expect(result.success).toBe(false);
      });
    });

    describe('email', () => {
      it('should validate correct emails', () => {
        const validEmail = 'test@example.com';
        const result = CommonSchemas.email.safeParse(validEmail);

        expect(result.success).toBe(true);
      });

      it('should reject invalid emails', () => {
        const invalidEmail = 'not-an-email';
        const result = CommonSchemas.email.safeParse(invalidEmail);

        expect(result.success).toBe(false);
      });
    });

    describe('url', () => {
      it('should validate correct URLs', () => {
        const validUrl = 'https://example.com/path';
        const result = CommonSchemas.url.safeParse(validUrl);

        expect(result.success).toBe(true);
      });

      it('should reject invalid URLs', () => {
        const invalidUrl = 'not-a-url';
        const result = CommonSchemas.url.safeParse(invalidUrl);

        expect(result.success).toBe(false);
      });
    });

    describe('nigerianPhone', () => {
      it('should validate Nigerian phone numbers', () => {
        const validPhones = [
          '08012345678',
          '+2348012345678',
          '234 801 234 5678',
        ];

        validPhones.forEach((phone) => {
          const result = CommonSchemas.nigerianPhone.safeParse(phone);
          expect(result.success).toBe(true);
        });
      });

      it('should reject non-Nigerian phone numbers', () => {
        const invalidPhones = [
          '123',
          '+1 555 123 4567',
          'not-a-phone',
        ];

        invalidPhones.forEach((phone) => {
          const result = CommonSchemas.nigerianPhone.safeParse(phone);
          expect(result.success).toBe(false);
        });
      });
    });

    describe('positiveNumber', () => {
      it('should validate positive numbers', () => {
        expect(CommonSchemas.positiveNumber.safeParse(1).success).toBe(true);
        expect(CommonSchemas.positiveNumber.safeParse(100).success).toBe(true);
      });

      it('should reject zero and negative numbers', () => {
        expect(CommonSchemas.positiveNumber.safeParse(0).success).toBe(false);
        expect(CommonSchemas.positiveNumber.safeParse(-1).success).toBe(false);
      });
    });

    describe('score', () => {
      it('should validate scores 0-100', () => {
        expect(CommonSchemas.score.safeParse(0).success).toBe(true);
        expect(CommonSchemas.score.safeParse(50).success).toBe(true);
        expect(CommonSchemas.score.safeParse(100).success).toBe(true);
      });

      it('should reject scores outside 0-100', () => {
        expect(CommonSchemas.score.safeParse(-1).success).toBe(false);
        expect(CommonSchemas.score.safeParse(101).success).toBe(false);
      });
    });

    describe('pagination', () => {
      it('should validate pagination params', () => {
        const result = CommonSchemas.pagination.safeParse({
          page: 1,
          limit: 20,
        });

        expect(result.success).toBe(true);
      });

      it('should use defaults for missing params', () => {
        const result = CommonSchemas.pagination.safeParse({});

        expect(result.success).toBe(true);
        expect(result.data?.page).toBe(1);
        expect(result.data?.limit).toBe(20);
      });

      it('should cap limit at maximum', () => {
        const result = CommonSchemas.pagination.safeParse({
          page: 1,
          limit: 1000,
        });

        expect(result.success).toBe(true);
        expect(result.data?.limit).toBeLessThanOrEqual(100);
      });
    });

    describe('dateRange', () => {
      it('should validate date range', () => {
        const result = CommonSchemas.dateRange.safeParse({
          startDate: '2024-01-01',
          endDate: '2024-12-31',
        });

        expect(result.success).toBe(true);
      });

      it('should reject invalid date format', () => {
        const result = CommonSchemas.dateRange.safeParse({
          startDate: 'not-a-date',
          endDate: '2024-12-31',
        });

        expect(result.success).toBe(false);
      });
    });
  });
});
