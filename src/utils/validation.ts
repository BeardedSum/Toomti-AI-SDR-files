import { z, ZodError, ZodSchema } from 'zod';
import { ValidationError } from './errors';

/**
 * Validate data against a Zod schema
 * Throws ValidationError if validation fails
 */
export function validate<T>(schema: ZodSchema<T>, data: unknown): T {
  try {
    return schema.parse(data);
  } catch (error) {
    if (error instanceof ZodError) {
      const details = error.errors.map((err) => ({
        field: err.path.join('.'),
        issue: err.message,
      }));
      throw new ValidationError('Validation failed', details);
    }
    throw error;
  }
}

/**
 * Safe validation that returns result instead of throwing
 */
export function safeValidate<T>(
  schema: ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; errors: Array<{ field: string; issue: string }> } {
  const result = schema.safeParse(data);

  if (result.success) {
    return { success: true, data: result.data };
  }

  const errors = result.error.errors.map((err) => ({
    field: err.path.join('.'),
    issue: err.message,
  }));

  return { success: false, errors };
}

/**
 * Common validation schemas
 */
export const CommonSchemas = {
  uuid: z.string().uuid(),
  email: z.string().email(),
  url: z.string().url(),
  phoneNigeria: z.string().regex(/^\+234[0-9]{10}$/, 'Invalid Nigerian phone number'),
  positiveInt: z.number().int().positive(),
  score: z.number().min(0).max(100),
  nonEmptyString: z.string().min(1),
  dateString: z.string().datetime(),
};

/**
 * Pagination schema
 */
export const PaginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export type PaginationInput = z.infer<typeof PaginationSchema>;

/**
 * Calculate offset from pagination params
 */
export function calculateOffset(page: number, limit: number): number {
  return (page - 1) * limit;
}

/**
 * Validate Nigerian phone number format
 */
export function isValidNigerianPhone(phone: string): boolean {
  const nigerianPhoneRegex = /^\+234[0-9]{10}$/;
  return nigerianPhoneRegex.test(phone);
}

/**
 * Validate URL with optional allowed domains
 */
export function isValidUrl(url: string, allowedDomains?: string[]): boolean {
  try {
    const parsed = new URL(url);
    if (allowedDomains && allowedDomains.length > 0) {
      return allowedDomains.some((domain) => parsed.hostname.endsWith(domain));
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Sanitize string for safe logging (remove potential PII)
 */
export function sanitizeForLogging(text: string): string {
  // Remove email addresses
  let sanitized = text.replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL]');
  // Remove phone numbers
  sanitized = sanitized.replace(/\+?[0-9]{10,14}/g, '[PHONE]');
  return sanitized;
}

/**
 * Validate company name format
 */
export function isValidCompanyName(name: string): boolean {
  return name.length >= 2 && name.length <= 200;
}
