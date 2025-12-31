// Re-export all configuration
export * from './database';
export * from './redis';
export * from './ai';

import 'dotenv/config';

/**
 * Application configuration
 */
export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  isProduction: process.env.NODE_ENV === 'production',
  isDevelopment: process.env.NODE_ENV === 'development',

  // Database
  databaseUrl: process.env.DATABASE_URL || '',

  // Redis
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',

  // AI Providers
  openrouterApiKey: process.env.OPENROUTER_API_KEY || '',
  groqApiKey: process.env.GROQ_API_KEY || '',
  togetherApiKey: process.env.TOGETHER_API_KEY || '',

  // Twenty CRM
  twentyCrmUrl: process.env.TWENTY_CRM_URL || 'http://localhost:3001',
  twentyApiKey: process.env.TWENTY_API_KEY || '',

  // Security
  internalApiKey: process.env.INTERNAL_API_KEY || '',
  jwtSecret: process.env.JWT_SECRET || 'development-secret',

  // Scraping
  brightDataUsername: process.env.BRIGHT_DATA_USERNAME,
  brightDataPassword: process.env.BRIGHT_DATA_PASSWORD,
  brightDataHost: process.env.BRIGHT_DATA_HOST,

  // WhatsApp
  whatsappBusinessId: process.env.WHATSAPP_BUSINESS_ID,
  whatsappApiToken: process.env.WHATSAPP_API_TOKEN,

  // LinkedIn
  linkedinCookie: process.env.LINKEDIN_COOKIE,

  // Monitoring
  sentryDsn: process.env.SENTRY_DSN,
  logflareApiKey: process.env.LOGFLARE_API_KEY,
  logflareSourceId: process.env.LOGFLARE_SOURCE_ID,

  // Enrichment (Clay)
  clayApiKey: process.env.CLAY_API_KEY,
} as const;

/**
 * Validate required configuration
 */
export function validateConfig(): void {
  const required = ['DATABASE_URL'];

  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
}

export default config;
