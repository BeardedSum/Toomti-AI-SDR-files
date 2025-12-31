// Re-export all utilities
export * from './logger';
export * from './errors';
export * from './validation';
export * from './constants';

/**
 * Sleep utility for rate limiting
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Retry utility with exponential backoff
 */
export async function retry<T>(
  fn: () => Promise<T>,
  options: {
    attempts?: number;
    delayMs?: number;
    backoffMultiplier?: number;
    onRetry?: (error: Error, attempt: number) => void;
  } = {}
): Promise<T> {
  const { attempts = 3, delayMs = 1000, backoffMultiplier = 2, onRetry } = options;

  let lastError: Error = new Error('Retry failed');

  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt === attempts) {
        throw lastError;
      }

      if (onRetry) {
        onRetry(lastError, attempt);
      }

      const delay = delayMs * Math.pow(backoffMultiplier, attempt - 1);
      await sleep(delay);
    }
  }

  throw lastError;
}

/**
 * Hash a string for cache keys
 */
export function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

/**
 * Format Nigerian Naira
 */
export function formatNaira(amount: number, includeKobo: boolean = false): string {
  if (includeKobo) {
    return `₦${(amount / 100).toLocaleString('en-NG', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `₦${amount.toLocaleString('en-NG')}`;
}

/**
 * Truncate text to max length with ellipsis
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength - 3) + '...';
}

/**
 * Extract domain from URL
 */
export function extractDomain(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.hostname;
  } catch {
    return null;
  }
}

/**
 * Check if date is within business hours (Nigeria)
 */
export function isBusinessHours(date: Date = new Date()): boolean {
  const nigeriaTime = new Date(date.toLocaleString('en-US', { timeZone: 'Africa/Lagos' }));
  const hour = nigeriaTime.getHours();
  const day = nigeriaTime.getDay();

  // Monday (1) to Friday (5), 9 AM to 5 PM
  return day >= 1 && day <= 5 && hour >= 9 && hour < 17;
}

/**
 * Get next business hour timestamp
 */
export function getNextBusinessHour(): Date {
  const now = new Date();
  const nigeriaTime = new Date(now.toLocaleString('en-US', { timeZone: 'Africa/Lagos' }));

  let targetDate = new Date(nigeriaTime);
  const hour = targetDate.getHours();
  const day = targetDate.getDay();

  // If weekend, move to Monday
  if (day === 0) {
    targetDate.setDate(targetDate.getDate() + 1);
  } else if (day === 6) {
    targetDate.setDate(targetDate.getDate() + 2);
  }

  // If before business hours, set to 9 AM
  if (hour < 9) {
    targetDate.setHours(9, 0, 0, 0);
  }
  // If after business hours, move to next day 9 AM
  else if (hour >= 17) {
    targetDate.setDate(targetDate.getDate() + 1);
    // Skip weekend
    const newDay = targetDate.getDay();
    if (newDay === 0) targetDate.setDate(targetDate.getDate() + 1);
    if (newDay === 6) targetDate.setDate(targetDate.getDate() + 2);
    targetDate.setHours(9, 0, 0, 0);
  }

  return targetDate;
}

/**
 * Generate a simple unique ID
 */
export function generateId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Clean and normalize company name
 */
export function normalizeCompanyName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[^\w\s&.-]/g, '')
    .toLowerCase();
}

/**
 * Check if string contains any keywords (case-insensitive)
 */
export function containsKeywords(text: string, keywords: readonly string[]): boolean {
  const lowerText = text.toLowerCase();
  return keywords.some((keyword) => lowerText.includes(keyword.toLowerCase()));
}
