/**
 * Company Website Analyzer
 *
 * Extracts intelligence from fleet operator company websites.
 * Detects tech footprint, fleet size, services, and contact info.
 */

import { logger } from '@/utils/logger';
import { Crawl4AIClient } from '../crawl4ai';
import {
  CompanyIntelligence,
  TechIndicator,
  FleetIndicator,
  WebsiteContact,
  SignalSourceType,
  FLEET_KEYWORDS,
} from '../types';

/**
 * Known telematics/tracking systems to detect
 */
const TECH_SYSTEMS: Record<string, { keywords: string[]; type: 'telematics' | 'gps' | 'erp' }> = {
  tramigo: {
    keywords: ['tramigo', 'tramigocloud'],
    type: 'telematics',
  },
  cartrack: {
    keywords: ['cartrack', 'car track'],
    type: 'telematics',
  },
  fleetcomplete: {
    keywords: ['fleet complete', 'fleetcomplete'],
    type: 'telematics',
  },
  samsara: {
    keywords: ['samsara'],
    type: 'telematics',
  },
  geotab: {
    keywords: ['geotab', 'geo tab'],
    type: 'telematics',
  },
  gpsTracking: {
    keywords: ['gps tracking', 'gps tracker', 'vehicle tracking'],
    type: 'gps',
  },
  sap: {
    keywords: ['sap', 'sap logistics', 'sap transport'],
    type: 'erp',
  },
  oracle: {
    keywords: ['oracle', 'oracle transport'],
    type: 'erp',
  },
  excel: {
    keywords: ['excel', 'spreadsheet', 'manual tracking'],
    type: 'erp',
  },
};

/**
 * Pages to analyze on company websites
 */
const PAGES_TO_ANALYZE = [
  '', // Homepage
  '/about',
  '/about-us',
  '/services',
  '/our-services',
  '/fleet',
  '/our-fleet',
  '/contact',
  '/contact-us',
];

/**
 * Company Website Scraper Class
 */
export class CompanyWebsiteScraper {
  private crawler: Crawl4AIClient;

  constructor(crawler: Crawl4AIClient) {
    this.crawler = crawler;
  }

  /**
   * Analyze a company website for intelligence
   */
  async analyzeCompany(domain: string): Promise<CompanyIntelligence> {
    const baseUrl = domain.startsWith('http') ? domain : `https://${domain}`;
    logger.info({ domain }, 'CompanyWebsiteScraper.analyzeCompany started');

    const intelligence: CompanyIntelligence = {
      domain,
      companyName: '',
      services: [],
      locations: [],
      techIndicators: [],
      fleetIndicators: [],
      contacts: [],
      scrapedAt: new Date(),
    };

    try {
      // Scrape multiple pages in parallel
      const pageUrls = PAGES_TO_ANALYZE.map((page) => `${baseUrl}${page}`);

      const results = await this.crawler.scrapeBatch(pageUrls, {
        rateLimit: 2000,
        concurrency: 2,
        retries: 1,
      });

      // Aggregate content from all pages
      const allContent = results.map((r) => r.markdown).join('\n\n');

      // Extract intelligence
      intelligence.companyName = this.extractCompanyName(results[0]?.markdown || '', domain);
      intelligence.description = this.extractDescription(allContent);
      intelligence.services = this.extractServices(allContent);
      intelligence.locations = this.extractLocations(allContent);
      intelligence.techIndicators = this.extractTechIndicators(allContent);
      intelligence.fleetIndicators = this.extractFleetIndicators(allContent);
      intelligence.contacts = this.extractContacts(allContent);

      logger.info(
        {
          domain,
          techIndicators: intelligence.techIndicators.length,
          contacts: intelligence.contacts.length,
        },
        'CompanyWebsiteScraper.analyzeCompany completed'
      );

      return intelligence;
    } catch (error) {
      logger.error({ error, domain }, 'CompanyWebsiteScraper.analyzeCompany failed');
      return intelligence;
    }
  }

  /**
   * Extract fleet-related info from any text content
   */
  extractFleetInfo(content: string): {
    hasFleetIndicators: boolean;
    fleetSize?: { min: number; max: number };
    vehicleTypes: string[];
    serviceAreas: string[];
  } {
    const result = {
      hasFleetIndicators: false,
      vehicleTypes: [] as string[],
      serviceAreas: [] as string[],
    };

    const contentLower = content.toLowerCase();

    // Check for fleet keywords
    result.hasFleetIndicators = FLEET_KEYWORDS.some((kw) => contentLower.includes(kw));

    // Extract fleet size
    const fleetSizeMatch = content.match(
      /(?:fleet of|over|more than|approximately)?\s*(\d{1,4})\+?\s*(?:vehicles|trucks|trailers|vans|fleet)/i
    );
    if (fleetSizeMatch) {
      const size = parseInt(fleetSizeMatch[1]);
      return {
        ...result,
        fleetSize: { min: size, max: size * 1.2 },
      };
    }

    // Extract vehicle types
    const vehicleTypes = ['truck', 'trailer', 'van', 'tanker', 'flatbed', 'container', 'pickup'];
    for (const type of vehicleTypes) {
      if (contentLower.includes(type)) {
        result.vehicleTypes.push(type);
      }
    }

    // Extract service areas
    const nigerianStates = [
      'lagos',
      'kano',
      'abuja',
      'port harcourt',
      'ibadan',
      'kaduna',
      'enugu',
      'warri',
      'benin',
      'onitsha',
    ];
    for (const state of nigerianStates) {
      if (contentLower.includes(state)) {
        result.serviceAreas.push(state.charAt(0).toUpperCase() + state.slice(1));
      }
    }

    return result;
  }

  /**
   * Extract contact information from content
   */
  extractContactInfo(
    content: string
  ): Array<{ type: 'email' | 'phone' | 'address'; value: string }> {
    const contacts: Array<{ type: 'email' | 'phone' | 'address'; value: string }> = [];

    // Extract emails
    const emailMatches = content.match(/[\w.-]+@[\w.-]+\.\w{2,}/g) || [];
    for (const email of emailMatches) {
      if (!email.includes('example') && !email.includes('your')) {
        contacts.push({ type: 'email', value: email });
      }
    }

    // Extract Nigerian phone numbers
    const phoneMatches =
      content.match(/(?:\+234|0)[789]\d{9}|\+234\s*[789]\d{2}\s*\d{3}\s*\d{4}/g) || [];
    for (const phone of phoneMatches) {
      contacts.push({ type: 'phone', value: phone.replace(/\s/g, '') });
    }

    // Extract addresses
    const addressMatch = content.match(
      /\d+[A-Za-z\s,]+(?:Street|Road|Avenue|Close|Crescent|Way|Lane)[A-Za-z\s,]+(?:Lagos|Abuja|Kano|Nigeria)/gi
    );
    if (addressMatch) {
      contacts.push({ type: 'address', value: addressMatch[0] });
    }

    return contacts;
  }

  /**
   * Extract tech stack from content
   */
  extractTechStack(
    content: string
  ): Array<{ system: string; type: string; confidence: number }> {
    const detected: Array<{ system: string; type: string; confidence: number }> = [];
    const contentLower = content.toLowerCase();

    for (const [system, config] of Object.entries(TECH_SYSTEMS)) {
      for (const keyword of config.keywords) {
        if (contentLower.includes(keyword)) {
          detected.push({
            system,
            type: config.type,
            confidence: 0.8,
          });
          break;
        }
      }
    }

    return detected;
  }

  /**
   * Extract service areas from content
   */
  extractServiceAreas(content: string): string[] {
    const areas: string[] = [];
    const contentLower = content.toLowerCase();

    // Nigerian states and major cities
    const locations = [
      'lagos',
      'kano',
      'abuja',
      'port harcourt',
      'ibadan',
      'kaduna',
      'enugu',
      'warri',
      'benin city',
      'onitsha',
      'ilorin',
      'jos',
      'owerri',
      'calabar',
      'uyo',
      'nationwide',
      'all states',
    ];

    for (const loc of locations) {
      if (contentLower.includes(loc)) {
        areas.push(loc.charAt(0).toUpperCase() + loc.slice(1));
      }
    }

    // Check for regional patterns
    if (contentLower.includes('south-west') || contentLower.includes('southwest')) {
      areas.push('South-West Nigeria');
    }
    if (contentLower.includes('north') && contentLower.includes('nigeria')) {
      areas.push('Northern Nigeria');
    }

    return [...new Set(areas)];
  }

  // Private helper methods

  private extractCompanyName(content: string, domain: string): string {
    // Try to extract from title or prominent text
    const titleMatch =
      content.match(/^#\s*(.+)$/m) ||
      content.match(/welcome to\s+(.+?)[\n|.]/i) ||
      content.match(/\*\*(.+?(?:Ltd|Limited|Plc|Nigeria))\*\*/i);

    if (titleMatch) {
      return titleMatch[1].trim();
    }

    // Fallback to domain name
    return domain
      .replace(/^www\./, '')
      .replace(/\.(com|ng|co|com\.ng).*/, '')
      .replace(/-/g, ' ')
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }

  private extractDescription(content: string): string | undefined {
    // Look for about section or meta description
    const aboutMatch =
      content.match(/about\s+(?:us|company)[\s\S]{0,50}([\s\S]{50,300}?)\n\n/i) ||
      content.match(/we\s+are\s+([\s\S]{50,200}?)\./i) ||
      content.match(/(?:leading|premier|trusted)\s+([\s\S]{30,150})/i);

    if (aboutMatch) {
      return aboutMatch[1].trim().slice(0, 500);
    }

    return undefined;
  }

  private extractServices(content: string): string[] {
    const services: string[] = [];
    const contentLower = content.toLowerCase();

    const serviceKeywords = [
      'haulage',
      'logistics',
      'freight',
      'delivery',
      'transport',
      'warehousing',
      'distribution',
      'courier',
      'cargo',
      'container',
      'tanker',
      'bulk',
      'cold chain',
      'refrigerated',
      'last mile',
      'cross-border',
    ];

    for (const keyword of serviceKeywords) {
      if (contentLower.includes(keyword)) {
        services.push(keyword.charAt(0).toUpperCase() + keyword.slice(1));
      }
    }

    return [...new Set(services)];
  }

  private extractLocations(content: string): string[] {
    return this.extractServiceAreas(content);
  }

  private extractTechIndicators(content: string): TechIndicator[] {
    const indicators: TechIndicator[] = [];
    const techStack = this.extractTechStack(content);

    for (const tech of techStack) {
      indicators.push({
        name: tech.system,
        confidence: tech.confidence,
        evidence: `Detected ${tech.type} system: ${tech.system}`,
      });
    }

    return indicators;
  }

  private extractFleetIndicators(content: string): FleetIndicator[] {
    const indicators: FleetIndicator[] = [];
    const fleetInfo = this.extractFleetInfo(content);

    if (fleetInfo.fleetSize) {
      indicators.push({
        type: 'FLEET_SIZE',
        value: `${fleetInfo.fleetSize.min}-${Math.round(fleetInfo.fleetSize.max)} vehicles`,
        confidence: 0.7,
      });
    }

    for (const vehicleType of fleetInfo.vehicleTypes) {
      indicators.push({
        type: 'VEHICLE_TYPES',
        value: vehicleType,
        confidence: 0.8,
      });
    }

    for (const area of fleetInfo.serviceAreas) {
      indicators.push({
        type: 'SERVICE_AREA',
        value: area,
        confidence: 0.9,
      });
    }

    return indicators;
  }

  private extractContacts(content: string): WebsiteContact[] {
    const contacts: WebsiteContact[] = [];
    const contactInfo = this.extractContactInfo(content);

    // Group by potential person
    const emails = contactInfo.filter((c) => c.type === 'email');
    const phones = contactInfo.filter((c) => c.type === 'phone');

    // Create contact entries
    if (emails.length > 0 || phones.length > 0) {
      contacts.push({
        email: emails[0]?.value,
        phone: phones[0]?.value,
      });

      // Add additional contacts if multiple found
      for (let i = 1; i < Math.max(emails.length, phones.length); i++) {
        contacts.push({
          email: emails[i]?.value,
          phone: phones[i]?.value,
        });
      }
    }

    return contacts.slice(0, 5); // Limit to 5 contacts
  }
}
