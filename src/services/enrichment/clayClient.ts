/**
 * Clay API Client
 *
 * Provides company and contact enrichment via Clay's waterfall API.
 * Falls back to mock data when API key is not configured.
 */

import { config } from '@/config';
import { logger } from '@/utils/logger';
import {
  CompanyEnrichment,
  Contact,
  ContactSearchCriteria,
  EnrichmentResult,
  EnrichmentSource,
  FleetCompanyDetails,
  DecisionMaker,
  DecisionPower,
  PreferredChannel,
  EmailVerificationResult,
} from '@/types/enrichment';

/**
 * Clay API Client with mock fallback for development
 */
export class ClayClient {
  private apiKey: string | undefined;
  private baseUrl = 'https://api.clay.com/v1';
  private timeout = 30000;

  constructor() {
    this.apiKey = config.clayApiKey;
    if (!this.apiKey) {
      logger.warn('Clay API key not configured - using mock data');
    }
  }

  /**
   * Check if Clay API is properly configured
   */
  isConfigured(): boolean {
    return !!this.apiKey;
  }

  /**
   * Enrich company data by domain
   */
  async enrichCompany(domain: string): Promise<EnrichmentResult<CompanyEnrichment>> {
    logger.info({ domain }, 'ClayClient.enrichCompany started');

    if (!this.isConfigured()) {
      const mockData = this.mockEnrichCompany(domain);
      return {
        data: mockData,
        source: EnrichmentSource.MOCK,
        confidence: 0.5,
      };
    }

    try {
      const response = await fetch(`${this.baseUrl}/enrich/company`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ domain }),
        signal: AbortSignal.timeout(this.timeout),
      });

      if (!response.ok) {
        throw new Error(`Clay API error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as CompanyEnrichment;

      logger.info({ domain, company: data.name }, 'ClayClient.enrichCompany completed');

      return {
        data,
        source: EnrichmentSource.CLAY,
        confidence: 0.9,
      };
    } catch (error) {
      logger.error({ error, domain }, 'ClayClient.enrichCompany failed');
      // Fall back to mock on error
      const mockData = this.mockEnrichCompany(domain);
      return {
        data: mockData,
        source: EnrichmentSource.MOCK,
        confidence: 0.3,
      };
    }
  }

  /**
   * Find contacts at a company by domain and criteria
   * Uses waterfall logic: Apollo → Hunter → Clearbit
   */
  async findContacts(criteria: ContactSearchCriteria): Promise<EnrichmentResult<Contact[]>> {
    const { companyDomain, titles = [], limit = 10 } = criteria;
    logger.info({ companyDomain, titles }, 'ClayClient.findContacts started');

    if (!this.isConfigured()) {
      const mockData = this.mockFindContacts(companyDomain, titles);
      return {
        data: mockData,
        source: EnrichmentSource.MOCK,
        confidence: 0.5,
      };
    }

    try {
      const response = await fetch(`${this.baseUrl}/enrich/contacts`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          domain: companyDomain,
          titles,
          limit,
          seniority: criteria.seniority,
          departments: criteria.departments,
        }),
        signal: AbortSignal.timeout(this.timeout),
      });

      if (!response.ok) {
        throw new Error(`Clay API error: ${response.status} ${response.statusText}`);
      }

      const data = (await response.json()) as Contact[];

      logger.info(
        { companyDomain, contactCount: data.length },
        'ClayClient.findContacts completed'
      );

      return {
        data,
        source: EnrichmentSource.CLAY,
        confidence: 0.85,
      };
    } catch (error) {
      logger.error({ error, companyDomain }, 'ClayClient.findContacts failed');
      const mockData = this.mockFindContacts(companyDomain, titles);
      return {
        data: mockData,
        source: EnrichmentSource.MOCK,
        confidence: 0.3,
      };
    }
  }

  /**
   * Find decision makers at a company (fleet-specific)
   */
  async findDecisionMakers(
    companyDomain: string,
    titles?: string[]
  ): Promise<EnrichmentResult<DecisionMaker[]>> {
    const fleetTitles = titles || [
      'Fleet Manager',
      'Operations Manager',
      'Operations Director',
      'Logistics Manager',
      'Transport Manager',
      'CEO',
      'Managing Director',
      'General Manager',
      'COO',
    ];

    const contactsResult = await this.findContacts({
      companyDomain,
      titles: fleetTitles,
    });

    // Enhance contacts with decision maker info
    const decisionMakers: DecisionMaker[] = contactsResult.data.map((contact) => ({
      ...contact,
      decisionPower: this.inferDecisionPower(contact.title),
      preferredChannel: PreferredChannel.WHATSAPP, // Default for Nigerian market
    }));

    // Sort by decision power
    decisionMakers.sort((a, b) => {
      const powerOrder = {
        [DecisionPower.FINAL_DECISION]: 0,
        [DecisionPower.STRONG_INFLUENCE]: 1,
        [DecisionPower.RECOMMENDER]: 2,
        [DecisionPower.USER]: 3,
        [DecisionPower.UNKNOWN]: 4,
      };
      return powerOrder[a.decisionPower] - powerOrder[b.decisionPower];
    });

    return {
      data: decisionMakers,
      source: contactsResult.source,
      confidence: contactsResult.confidence,
    };
  }

  /**
   * Verify an email address
   */
  async verifyEmail(email: string): Promise<EmailVerificationResult> {
    logger.info({ email: email.replace(/@.*/, '@***') }, 'ClayClient.verifyEmail started');

    if (!this.isConfigured()) {
      return this.mockVerifyEmail(email);
    }

    try {
      const response = await fetch(`${this.baseUrl}/verify/email`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
        signal: AbortSignal.timeout(this.timeout),
      });

      if (!response.ok) {
        throw new Error(`Clay API error: ${response.status}`);
      }

      return (await response.json()) as EmailVerificationResult;
    } catch (error) {
      logger.error({ error }, 'ClayClient.verifyEmail failed');
      return this.mockVerifyEmail(email);
    }
  }

  /**
   * Enrich for fleet-specific company details
   */
  async enrichFleetCompany(domain: string): Promise<EnrichmentResult<FleetCompanyDetails>> {
    const baseResult = await this.enrichCompany(domain);

    // Enhance with fleet-specific mock data for now
    const fleetDetails: FleetCompanyDetails = {
      ...baseResult.data,
      fleetSize: {
        min: 10,
        max: 50,
        confidence: 0.6,
        source: 'estimated',
      },
      serviceAreas: ['Lagos', 'Kano', 'Port Harcourt'],
      vehicleTypes: ['Trucks', 'Trailers'],
    };

    return {
      data: fleetDetails,
      source: baseResult.source,
      confidence: baseResult.confidence * 0.8, // Lower confidence for estimates
    };
  }

  // ============================================
  // Mock Methods for Development
  // ============================================

  private mockEnrichCompany(domain: string): CompanyEnrichment {
    const companyName = domain
      .replace(/\.(com|ng|co|com\.ng).*/, '')
      .replace(/-/g, ' ')
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');

    return {
      name: `${companyName} Ltd`,
      domain,
      industry: 'Logistics & Transportation',
      employeeCount: '50-100',
      linkedInUrl: `https://linkedin.com/company/${domain.split('.')[0]}`,
      description: `${companyName} is a fleet and logistics company operating in Nigeria.`,
      location: {
        city: 'Lagos',
        state: 'Lagos',
        country: 'Nigeria',
      },
      foundedYear: 2015,
    };
  }

  private mockFindContacts(domain: string, titles: string[]): Contact[] {
    const nigerianNames = [
      { first: 'Chukwu', last: 'Emeka' },
      { first: 'Adebayo', last: 'Ojo' },
      { first: 'Fatima', last: 'Ibrahim' },
      { first: 'Oluwaseun', last: 'Adeyemi' },
      { first: 'Mohammed', last: 'Suleiman' },
    ];

    const defaultTitles = [
      'Fleet Manager',
      'Operations Manager',
      'Managing Director',
      'Logistics Coordinator',
      'Transport Supervisor',
    ];

    const titlesToUse = titles.length > 0 ? titles : defaultTitles;
    const domainBase = domain.split('.')[0];

    return titlesToUse.slice(0, 5).map((title, i) => {
      const name = nigerianNames[i % nigerianNames.length];
      const firstName = name.first.toLowerCase();
      return {
        name: `${name.first} ${name.last}`,
        title,
        email: `${firstName}.${name.last.toLowerCase()}@${domain}`,
        phone: `+234 ${['801', '802', '803', '805', '806'][i]}${Math.random().toString().slice(2, 9)}`,
        linkedIn: `https://linkedin.com/in/${firstName}-${name.last.toLowerCase()}-${domainBase}`,
        verified: false,
        confidence: 0.6,
      };
    });
  }

  private mockVerifyEmail(email: string): EmailVerificationResult {
    // Basic email format validation
    const isValidFormat = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    return {
      email,
      isValid: isValidFormat,
      isDeliverable: isValidFormat,
      provider: email.includes('gmail')
        ? 'Google'
        : email.includes('yahoo')
          ? 'Yahoo'
          : 'Unknown',
      confidence: 0.5,
    };
  }

  private inferDecisionPower(title: string): DecisionPower {
    const titleLower = title.toLowerCase();

    if (
      titleLower.includes('ceo') ||
      titleLower.includes('managing director') ||
      titleLower.includes('owner') ||
      titleLower.includes('founder')
    ) {
      return DecisionPower.FINAL_DECISION;
    }

    if (
      titleLower.includes('director') ||
      titleLower.includes('coo') ||
      titleLower.includes('vp') ||
      titleLower.includes('head of')
    ) {
      return DecisionPower.STRONG_INFLUENCE;
    }

    if (titleLower.includes('manager') || titleLower.includes('lead')) {
      return DecisionPower.RECOMMENDER;
    }

    if (
      titleLower.includes('coordinator') ||
      titleLower.includes('supervisor') ||
      titleLower.includes('analyst')
    ) {
      return DecisionPower.USER;
    }

    return DecisionPower.UNKNOWN;
  }
}

/**
 * Singleton instance
 */
export const clayClient = new ClayClient();
