/**
 * Enrichment Types
 *
 * Type definitions for Clay API and other enrichment services.
 */

/**
 * Company enrichment data returned from Clay API
 */
export interface CompanyEnrichment {
  name: string;
  domain: string;
  industry: string;
  employeeCount: string;
  linkedInUrl: string | null;
  description?: string;
  location?: CompanyLocation;
  technologies?: string[];
  fundingStage?: string;
  revenue?: string;
  foundedYear?: number;
  socialProfiles?: SocialProfiles;
}

/**
 * Company location details
 */
export interface CompanyLocation {
  city?: string;
  state?: string;
  country: string;
  address?: string;
}

/**
 * Social media profiles
 */
export interface SocialProfiles {
  linkedIn?: string;
  twitter?: string;
  facebook?: string;
  instagram?: string;
}

/**
 * Contact/person data from enrichment
 */
export interface Contact {
  name: string;
  title: string;
  email: string | null;
  phone?: string | null;
  linkedIn: string | null;
  verified?: boolean;
  confidence?: number;
}

/**
 * Contact search criteria
 */
export interface ContactSearchCriteria {
  companyDomain: string;
  titles?: string[];
  seniority?: SeniorityLevel[];
  departments?: Department[];
  limit?: number;
}

/**
 * Seniority levels for contact search
 */
export enum SeniorityLevel {
  C_LEVEL = 'C_LEVEL',
  VP = 'VP',
  DIRECTOR = 'DIRECTOR',
  MANAGER = 'MANAGER',
  SENIOR = 'SENIOR',
  ENTRY = 'ENTRY',
}

/**
 * Department categories for contact search
 */
export enum Department {
  OPERATIONS = 'OPERATIONS',
  LOGISTICS = 'LOGISTICS',
  FLEET = 'FLEET',
  FINANCE = 'FINANCE',
  IT = 'IT',
  EXECUTIVE = 'EXECUTIVE',
  SALES = 'SALES',
  HR = 'HR',
}

/**
 * Email verification result
 */
export interface EmailVerificationResult {
  email: string;
  isValid: boolean;
  isDeliverable: boolean;
  provider?: string;
  confidence: number;
}

/**
 * Enrichment request for batch processing
 */
export interface EnrichmentRequest {
  id: string;
  domain: string;
  requestedAt: Date;
  priority: EnrichmentPriority;
}

/**
 * Priority levels for enrichment requests
 */
export enum EnrichmentPriority {
  HIGH = 'HIGH',
  MEDIUM = 'MEDIUM',
  LOW = 'LOW',
}

/**
 * Enrichment result with metadata
 */
export interface EnrichmentResult<T> {
  data: T;
  source: EnrichmentSource;
  cachedAt?: Date;
  expiresAt?: Date;
  confidence: number;
}

/**
 * Data source for enrichment
 */
export enum EnrichmentSource {
  CLAY = 'CLAY',
  APOLLO = 'APOLLO',
  HUNTER = 'HUNTER',
  CLEARBIT = 'CLEARBIT',
  LINKEDIN = 'LINKEDIN',
  MANUAL = 'MANUAL',
  CACHE = 'CACHE',
  MOCK = 'MOCK',
}

/**
 * Waterfall enrichment options
 */
export interface WaterfallOptions {
  sources: EnrichmentSource[];
  timeout?: number;
  fallbackToMock?: boolean;
}

/**
 * Fleet-specific company details (Nigerian market)
 */
export interface FleetCompanyDetails extends CompanyEnrichment {
  fleetSize?: FleetSizeEstimate;
  serviceAreas?: string[];
  vehicleTypes?: string[];
  certifications?: string[];
  memberAssociations?: string[]; // LASMOTA, NURTW, etc.
}

/**
 * Fleet size estimation
 */
export interface FleetSizeEstimate {
  min: number;
  max: number;
  confidence: number;
  source: string;
}

/**
 * Decision maker profile for outreach
 */
export interface DecisionMaker extends Contact {
  decisionPower: DecisionPower;
  buyingSignals?: string[];
  preferredChannel?: PreferredChannel;
  bestContactTime?: string;
}

/**
 * Decision making power level
 */
export enum DecisionPower {
  FINAL_DECISION = 'FINAL_DECISION',
  STRONG_INFLUENCE = 'STRONG_INFLUENCE',
  RECOMMENDER = 'RECOMMENDER',
  USER = 'USER',
  UNKNOWN = 'UNKNOWN',
}

/**
 * Preferred contact channels
 */
export enum PreferredChannel {
  WHATSAPP = 'WHATSAPP',
  EMAIL = 'EMAIL',
  LINKEDIN = 'LINKEDIN',
  PHONE = 'PHONE',
}
