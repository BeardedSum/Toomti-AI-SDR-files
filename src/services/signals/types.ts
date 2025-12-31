/**
 * Signal Detection Types
 *
 * Type definitions for the multi-source signal intelligence system.
 */

/**
 * Signal source types - where signals can be detected from
 */
export enum SignalSourceType {
  JOB_POST = 'JOB_POST',
  NEWS_ARTICLE = 'NEWS_ARTICLE',
  COMPANY_WEBSITE = 'COMPANY_WEBSITE',
  LINKEDIN_PROFILE = 'LINKEDIN_PROFILE',
  LINKEDIN_JOB = 'LINKEDIN_JOB',
  LINKEDIN_POST = 'LINKEDIN_POST',
  INDUSTRY_DIRECTORY = 'INDUSTRY_DIRECTORY',
  ENRICHMENT_API = 'ENRICHMENT_API',
  GOOGLE_NEWS = 'GOOGLE_NEWS',
}

/**
 * Distress signal categories
 */
export enum SignalCategory {
  MANUAL_ADMIN = 'MANUAL_ADMIN',
  THEFT_FRAUD = 'THEFT_FRAUD',
  REACTIVE_MAINTENANCE = 'REACTIVE_MAINTENANCE',
  LEGACY_TECH = 'LEGACY_TECH',
  REGULATORY_FRICTION = 'REGULATORY_FRICTION',
  EXPANSION = 'EXPANSION',
  FINANCIAL_DISTRESS = 'FINANCIAL_DISTRESS',
  LEADERSHIP_CHANGE = 'LEADERSHIP_CHANGE',
  HIRING_SURGE = 'HIRING_SURGE',
  DOWNSIZING = 'DOWNSIZING',
}

/**
 * Detected signal from any source
 */
export interface Signal {
  id: string;
  sourceType: SignalSourceType;
  sourceUrl: string;
  companyName: string;
  companyDomain?: string;
  signalCategory: SignalCategory;
  signalScore: number; // 0-100
  evidence: string[];
  rawContent: string;
  detectedAt: Date;
  metadata: SignalMetadata;
}

/**
 * Signal metadata varies by source type
 */
export interface SignalMetadata {
  title?: string;
  publishedAt?: Date;
  author?: string;
  location?: string;
  contactInfo?: {
    name?: string;
    title?: string;
    email?: string;
    phone?: string;
  };
  [key: string]: unknown;
}

/**
 * Scraped content from Crawl4AI
 */
export interface ScrapedContent {
  url: string;
  markdown: string;
  title: string;
  scrapedAt: Date;
  sourceType: SignalSourceType;
  metadata?: Record<string, unknown>;
}

/**
 * Job posting scraped from job boards
 */
export interface JobPost {
  id: string;
  url: string;
  title: string;
  company: string;
  companyDomain?: string;
  location: string;
  description: string;
  requirements?: string[];
  postedAt?: Date;
  salary?: string;
  source: string; // 'jobberman', 'myjobmag', 'linkedin', etc.
}

/**
 * News article from news sources
 */
export interface NewsArticle {
  id: string;
  url: string;
  title: string;
  source: string;
  publishedAt: Date;
  content: string;
  summary?: string;
  mentionedCompanies: string[];
  keywords: string[];
}

/**
 * Company website intelligence
 */
export interface CompanyIntelligence {
  domain: string;
  companyName: string;
  description?: string;
  services: string[];
  locations: string[];
  techIndicators: TechIndicator[];
  fleetIndicators: FleetIndicator[];
  contacts: WebsiteContact[];
  scrapedAt: Date;
}

/**
 * Tech stack indicators found on website
 */
export interface TechIndicator {
  name: string;
  confidence: number;
  evidence: string;
}

/**
 * Fleet-related indicators
 */
export interface FleetIndicator {
  type: 'FLEET_SIZE' | 'VEHICLE_TYPES' | 'SERVICE_AREA' | 'CERTIFICATIONS';
  value: string;
  confidence: number;
}

/**
 * Contact found on website
 */
export interface WebsiteContact {
  name?: string;
  title?: string;
  email?: string;
  phone?: string;
  linkedIn?: string;
}

/**
 * LinkedIn company data
 */
export interface LinkedInCompany {
  url: string;
  name: string;
  description?: string;
  industry?: string;
  employeeCount?: string;
  headquarters?: string;
  website?: string;
  specialties?: string[];
}

/**
 * LinkedIn person/employee
 */
export interface LinkedInPerson {
  url: string;
  name: string;
  title: string;
  company: string;
  location?: string;
  connectionDegree?: number;
}

/**
 * Detection options for signal scanning
 */
export interface DetectionOptions {
  keywords: string[];
  includeJobs?: boolean;
  includeNews?: boolean;
  includeLinkedIn?: boolean;
  includeDirectories?: boolean;
  companyDomain?: string;
  dateRange?: {
    from: Date;
    to: Date;
  };
  limit?: number;
}

/**
 * Signal detection report
 */
export interface SignalReport {
  signals: Signal[];
  sourcesScanned: {
    jobBoards: number;
    news: number;
    websites: number;
    linkedIn: number;
    directories: number;
  };
  generatedAt: Date;
  duration: number; // milliseconds
}

/**
 * Daily detection report for cron jobs
 */
export interface DailyReport extends SignalReport {
  date: string;
  newCompanies: number;
  updatedCompanies: number;
  topSignals: Signal[];
}

/**
 * Job board configuration for scraping
 */
export interface JobBoardConfig {
  name: string;
  baseUrl: string;
  searchUrl: string;
  selectors: {
    jobCard: string;
    title: string;
    company: string;
    location: string;
    link: string;
    description?: string;
    postedDate?: string;
  };
  rateLimit: number; // requests per second
}

/**
 * News source configuration
 */
export interface NewsSourceConfig {
  name: string;
  baseUrl: string;
  searchUrl?: string;
  rssUrl?: string;
  selectors?: {
    article: string;
    title: string;
    date: string;
    content: string;
  };
}

/**
 * Crawl4AI scrape options
 */
export interface CrawlOptions {
  outputFormat?: 'markdown' | 'html' | 'text';
  waitFor?: string; // CSS selector to wait for
  timeout?: number;
  headers?: Record<string, string>;
  proxy?: string;
  javascript?: boolean;
  extract?: Record<string, string>; // CSS selectors for extraction
}

/**
 * Crawl4AI batch options
 */
export interface BatchCrawlOptions extends CrawlOptions {
  rateLimit?: number; // ms between requests
  concurrency?: number;
  retries?: number;
  onProgress?: (completed: number, total: number) => void;
}

/**
 * Search result from search engine scraping
 */
export interface SearchResult {
  url: string;
  title: string;
  snippet: string;
  position: number;
}

/**
 * Signal detector result
 */
export interface DetectorResult {
  category: SignalCategory;
  score: number;
  confidence: number;
  evidence: string[];
}

/**
 * Distress keywords by category
 */
export const DISTRESS_KEYWORDS: Record<SignalCategory, string[]> = {
  [SignalCategory.MANUAL_ADMIN]: [
    'excel',
    'spreadsheet',
    'manual',
    'paper-based',
    'whatsapp group',
    'handwritten',
    'logbook',
    'admin burden',
    'data entry',
  ],
  [SignalCategory.THEFT_FRAUD]: [
    'fuel theft',
    'pilferage',
    'fraud',
    'unauthorized',
    'missing fuel',
    'discrepancy',
    'diversion',
    'siphoning',
    'audit',
    'shortage',
  ],
  [SignalCategory.REACTIVE_MAINTENANCE]: [
    'breakdown',
    'emergency repair',
    'reactive',
    'unplanned maintenance',
    'repair cost',
    'mechanic',
    'downtime',
    'vehicle breakdown',
    'urgent repair',
  ],
  [SignalCategory.LEGACY_TECH]: [
    'tramigo',
    'gps only',
    'basic tracking',
    'outdated system',
    'old software',
    'legacy system',
    'no telematics',
    'upgrade',
    'modernize',
  ],
  [SignalCategory.REGULATORY_FRICTION]: [
    'frsc',
    'lasmota',
    'nurtw',
    'compliance',
    'permit',
    'license',
    'fine',
    'penalty',
    'regulation',
    'documentation',
  ],
  [SignalCategory.EXPANSION]: [
    'expanding',
    'growth',
    'new routes',
    'hiring drivers',
    'adding vehicles',
    'fleet expansion',
    'new location',
    'scale',
  ],
  [SignalCategory.FINANCIAL_DISTRESS]: [
    'cost reduction',
    'budget cut',
    'cash flow',
    'debt',
    'losses',
    'unprofitable',
    'struggling',
    'layoff',
  ],
  [SignalCategory.LEADERSHIP_CHANGE]: [
    'new ceo',
    'new md',
    'appointed',
    'leadership change',
    'new management',
    'restructuring',
    'takeover',
  ],
  [SignalCategory.HIRING_SURGE]: [
    'multiple positions',
    'urgently hiring',
    'immediate start',
    'bulk recruitment',
    'many vacancies',
  ],
  [SignalCategory.DOWNSIZING]: [
    'layoff',
    'redundancy',
    'downsizing',
    'closure',
    'shutting down',
    'liquidation',
  ],
};

/**
 * Nigerian fleet-related keywords
 */
export const FLEET_KEYWORDS = [
  'fleet',
  'logistics',
  'haulage',
  'transport',
  'trucking',
  'delivery',
  'courier',
  'freight',
  'cargo',
  'distribution',
  'warehouse',
  'supply chain',
  'driver',
  'vehicle',
  'truck',
  'trailer',
  'tanker',
  'dispatch',
];

/**
 * Nigerian locations for filtering
 */
export const NIGERIAN_LOCATIONS = [
  'lagos',
  'kano',
  'abuja',
  'port harcourt',
  'ibadan',
  'kaduna',
  'enugu',
  'warri',
  'benin city',
  'aba',
  'onitsha',
  'ilorin',
  'jos',
  'nigeria',
];
