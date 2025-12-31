/**
 * Application constants
 */

/**
 * Rate limits
 */
export const RATE_LIMITS = {
  SCRAPE_REQUESTS_PER_SECOND: Number(process.env.MAX_SCRAPE_REQUESTS_PER_SECOND) || 1,
  AI_REQUESTS_PER_MINUTE: Number(process.env.MAX_AI_REQUESTS_PER_MINUTE) || 30,
  OUTREACH_PER_DAY: Number(process.env.MAX_OUTREACH_PER_DAY) || 20,
  API_REQUESTS_PER_MINUTE: 100,
} as const;

/**
 * Cache TTLs (in seconds)
 */
export const CACHE_TTL = {
  COMPANY_RESEARCH: 7 * 24 * 60 * 60, // 7 days
  LEAD_SCORE: 30 * 24 * 60 * 60, // 30 days
  JOB_POST_PROCESSED: 90 * 24 * 60 * 60, // 90 days
  API_RESPONSE: 5 * 60, // 5 minutes
} as const;

/**
 * Cache key prefixes
 */
export const CACHE_KEYS = {
  RESEARCH: 'research:',
  SCORE: 'score:',
  JOB_POST: 'job:',
  RATE_LIMIT: 'ratelimit:',
} as const;

/**
 * Queue names
 */
export const QUEUE_NAMES = {
  SIGNAL_PROCESSOR: 'signal-processor',
  OUTREACH_SCHEDULER: 'outreach-scheduler',
  SCRAPER: 'scraper',
  RESEARCH_GENERATOR: 'research-generator',
} as const;

/**
 * Job board URLs
 */
export const JOB_BOARD_URLS = {
  JOBBERMAN: {
    BASE: 'https://www.jobberman.com',
    SEARCH: 'https://www.jobberman.com/jobs',
  },
  MYJOBMAG: {
    BASE: 'https://www.myjobmag.com',
    SEARCH: 'https://www.myjobmag.com/jobs',
  },
} as const;

/**
 * Default search keywords for fleet-related jobs
 */
export const DEFAULT_SEARCH_KEYWORDS = [
  'fleet manager',
  'logistics manager',
  'transport manager',
  'dispatch officer',
  'fleet coordinator',
  'vehicle maintenance',
  'driver supervisor',
  'haulage',
  'trucking',
] as const;

/**
 * Nigerian timezone
 */
export const NIGERIA_TIMEZONE = 'Africa/Lagos';

/**
 * Currency formatting
 */
export const CURRENCY = {
  CODE: 'NGN',
  SYMBOL: '₦',
  KOBO_PER_NAIRA: 100,
} as const;

/**
 * Outreach timing preferences (in Africa/Lagos timezone)
 */
export const OUTREACH_TIMING = {
  BEST_HOURS_START: 9, // 9 AM
  BEST_HOURS_END: 17, // 5 PM
  BEST_DAYS: [1, 2, 3, 4, 5], // Monday to Friday
  COOLDOWN_AFTER_BOUNCE_DAYS: 7,
  MAX_PER_COMPANY_PER_WEEK: 3,
} as const;

/**
 * Score thresholds
 */
export const SCORE_THRESHOLDS = {
  HIGH_PRIORITY: 70,
  MEDIUM: 50,
  LOW: 30,
} as const;

/**
 * Toomti value propositions
 */
export const TOOMTI_VALUE_PROPS = {
  FAILURE_PREDICTION_ACCURACY: '98%',
  MAINTENANCE_COST_REDUCTION: '35%',
  VEHICLES_MANAGED: '500+',
  MARKETS: ['Nigeria'],
} as const;

/**
 * AI prompt limits
 */
export const AI_LIMITS = {
  MAX_RESEARCH_TOKENS: 2000,
  MAX_OUTREACH_TOKENS: 1000,
  MAX_CLASSIFICATION_TOKENS: 500,
  MAX_CONTEXT_LENGTH: 8000,
} as const;

/**
 * Scraper configuration
 */
export const SCRAPER_CONFIG = {
  MAX_PAGES_PER_RUN: 10,
  MAX_POSTS_PER_PAGE: 20,
  REQUEST_TIMEOUT_MS: 30000,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY_MS: 1000,
} as const;

/**
 * Feature flags (loaded from env)
 */
export const FEATURE_FLAGS = {
  AUTO_OUTREACH: process.env.ENABLE_AUTO_OUTREACH === 'true',
  LINKEDIN_SYNC: process.env.ENABLE_LINKEDIN_SYNC === 'true',
  NEWS_MONITORING: process.env.ENABLE_NEWS_MONITORING === 'true',
} as const;
