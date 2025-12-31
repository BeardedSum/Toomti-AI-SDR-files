/**
 * Industry Directory Scraper
 *
 * Scrapes Nigerian industry directories for fleet operator listings.
 * Sources: LASMOTA, NURTW, MAN, business registries.
 */

import { logger } from '@/utils/logger';
import { Crawl4AIClient } from '../crawl4ai';
import {
  SignalSourceType,
  ScrapedContent,
  FLEET_KEYWORDS,
  NIGERIAN_LOCATIONS,
} from '../types';

/**
 * Directory listing entry
 */
export interface DirectoryListing {
  id: string;
  companyName: string;
  category: string;
  location: string;
  phone?: string;
  email?: string;
  website?: string;
  address?: string;
  description?: string;
  memberSince?: string;
  source: string;
  sourceUrl: string;
  scrapedAt: Date;
}

/**
 * Directory source configuration
 */
interface DirectorySourceConfig {
  name: string;
  baseUrl: string;
  searchUrl?: string;
  categories?: string[];
  selectors?: Record<string, string>;
}

/**
 * Pre-configured directory sources
 */
const DIRECTORY_SOURCES: Record<string, DirectorySourceConfig> = {
  lasmota: {
    name: 'LASMOTA',
    baseUrl: 'https://lasmota.org',
    searchUrl: 'https://lasmota.org/members',
    categories: ['Haulage', 'Logistics', 'Transport', 'Freight'],
  },
  nurtw: {
    name: 'NURTW',
    baseUrl: 'https://nurtw.org',
    searchUrl: 'https://nurtw.org/members',
    categories: ['Road Transport', 'Haulage', 'Commuter'],
  },
  man: {
    name: 'MAN Nigeria',
    baseUrl: 'https://manufacturersnigeria.org',
    searchUrl: 'https://manufacturersnigeria.org/members/logistics',
    categories: ['Logistics', 'Distribution', 'Warehousing'],
  },
  ngYellowPages: {
    name: 'Nigeria Yellow Pages',
    baseUrl: 'https://www.vconnect.com',
    searchUrl: 'https://www.vconnect.com/lagos/logistics-companies',
    categories: ['Logistics', 'Haulage', 'Transport', 'Freight'],
  },
  businessList: {
    name: 'BusinessList Nigeria',
    baseUrl: 'https://www.businesslist.com.ng',
    searchUrl: 'https://www.businesslist.com.ng/category/logistics',
    categories: ['Logistics', 'Transport', 'Shipping', 'Haulage'],
  },
};

/**
 * Industry Directory Scraper Class
 */
export class DirectoryScraper {
  private crawler: Crawl4AIClient;

  constructor(crawler: Crawl4AIClient) {
    this.crawler = crawler;
  }

  /**
   * Scrape a specific directory
   */
  async scrapeDirectory(directoryName: string): Promise<DirectoryListing[]> {
    const config = DIRECTORY_SOURCES[directoryName.toLowerCase()];
    if (!config) {
      logger.warn({ directoryName }, 'Unknown directory source');
      return [];
    }

    logger.info({ directory: config.name }, 'DirectoryScraper.scrapeDirectory started');

    try {
      if (!config.searchUrl) {
        logger.warn({ directory: config.name }, 'No search URL configured');
        return [];
      }

      const content = await this.crawler.scrapeToMarkdown(config.searchUrl, {
        timeout: 30000,
      });

      const listings = this.parseListings(content, config);

      logger.info(
        { directory: config.name, count: listings.length },
        'DirectoryScraper.scrapeDirectory completed'
      );

      return listings;
    } catch (error) {
      logger.error({ error, directory: config.name }, 'DirectoryScraper.scrapeDirectory failed');
      return [];
    }
  }

  /**
   * Scrape LASMOTA (Lagos State Motor Transport Authority)
   */
  async scrapeLasmota(): Promise<DirectoryListing[]> {
    return this.scrapeDirectory('lasmota');
  }

  /**
   * Scrape NURTW (National Union of Road Transport Workers)
   */
  async scrapeNurtw(): Promise<DirectoryListing[]> {
    return this.scrapeDirectory('nurtw');
  }

  /**
   * Scrape MAN (Manufacturers Association of Nigeria)
   */
  async scrapeMAN(): Promise<DirectoryListing[]> {
    return this.scrapeDirectory('man');
  }

  /**
   * Scrape Nigeria Yellow Pages / VConnect
   */
  async scrapeYellowPages(category?: string): Promise<DirectoryListing[]> {
    const config = DIRECTORY_SOURCES.ngYellowPages;
    logger.info({ category }, 'DirectoryScraper.scrapeYellowPages started');

    try {
      // Search multiple categories for logistics companies
      const categories = category
        ? [category]
        : ['logistics-companies', 'haulage-companies', 'freight-forwarding', 'transport-companies'];

      const listings: DirectoryListing[] = [];

      for (const cat of categories) {
        const searchUrl = `${config.baseUrl}/lagos/${cat}`;

        try {
          const content = await this.crawler.scrapeToMarkdown(searchUrl, {
            timeout: 30000,
          });

          const parsed = this.parseListings(content, { ...config, searchUrl });
          listings.push(...parsed);

          await this.sleep(2000); // Rate limiting
        } catch {
          logger.warn({ category: cat }, 'Failed to scrape category');
        }
      }

      const unique = this.deduplicateListings(listings);

      logger.info(
        { total: listings.length, unique: unique.length },
        'DirectoryScraper.scrapeYellowPages completed'
      );

      return unique;
    } catch (error) {
      logger.error({ error }, 'DirectoryScraper.scrapeYellowPages failed');
      return [];
    }
  }

  /**
   * Scrape BusinessList Nigeria
   */
  async scrapeBusinessList(category?: string): Promise<DirectoryListing[]> {
    const config = DIRECTORY_SOURCES.businessList;
    logger.info({ category }, 'DirectoryScraper.scrapeBusinessList started');

    try {
      const categories = category
        ? [category]
        : ['logistics', 'transportation', 'haulage', 'freight'];

      const listings: DirectoryListing[] = [];

      for (const cat of categories) {
        const searchUrl = `${config.baseUrl}/category/${cat}`;

        try {
          const content = await this.crawler.scrapeToMarkdown(searchUrl, {
            timeout: 30000,
          });

          const parsed = this.parseListings(content, { ...config, searchUrl });
          listings.push(...parsed);

          await this.sleep(2000);
        } catch {
          logger.warn({ category: cat }, 'Failed to scrape category');
        }
      }

      return this.deduplicateListings(listings);
    } catch (error) {
      logger.error({ error }, 'DirectoryScraper.scrapeBusinessList failed');
      return [];
    }
  }

  /**
   * Search across all directory sources
   */
  async searchAllDirectories(
    options?: { categories?: string[] }
  ): Promise<DirectoryListing[]> {
    logger.info({ options }, 'DirectoryScraper.searchAllDirectories started');

    const results = await Promise.allSettled([
      this.scrapeYellowPages(),
      this.scrapeBusinessList(),
      // Note: LASMOTA, NURTW, MAN may require authentication
      // this.scrapeLasmota(),
      // this.scrapeNurtw(),
    ]);

    const allListings: DirectoryListing[] = [];
    for (const result of results) {
      if (result.status === 'fulfilled') {
        allListings.push(...result.value);
      }
    }

    // Filter for fleet/logistics relevance
    const relevant = allListings.filter((listing) => this.isFleetRelated(listing));

    // Deduplicate
    const unique = this.deduplicateListings(relevant);

    logger.info(
      { total: allListings.length, relevant: relevant.length, unique: unique.length },
      'DirectoryScraper.searchAllDirectories completed'
    );

    return unique;
  }

  /**
   * Search for specific company in directories
   */
  async searchCompany(companyName: string): Promise<DirectoryListing[]> {
    logger.info({ companyName }, 'DirectoryScraper.searchCompany');

    const listings: DirectoryListing[] = [];

    // Search each directory with searchable URLs
    for (const [key, config] of Object.entries(DIRECTORY_SOURCES)) {
      if (!config.searchUrl) continue;

      try {
        const searchUrl = config.searchUrl.includes('?')
          ? `${config.searchUrl}&q=${encodeURIComponent(companyName)}`
          : `${config.searchUrl}?q=${encodeURIComponent(companyName)}`;

        const content = await this.crawler.scrapeToMarkdown(searchUrl, {
          timeout: 30000,
        });

        const found = this.parseListings(content, config);
        const matches = found.filter((l) =>
          l.companyName.toLowerCase().includes(companyName.toLowerCase())
        );

        listings.push(...matches);
        await this.sleep(1000);
      } catch {
        // Continue with other directories
      }
    }

    return listings;
  }

  // Private parsing methods

  private parseListings(
    content: ScrapedContent,
    config: DirectorySourceConfig
  ): DirectoryListing[] {
    const listings: DirectoryListing[] = [];
    const markdown = content.markdown;

    // Split by potential listing separators
    const sections = markdown.split(/(?=#{1,4}\s)|(?=\*\*[A-Z])|(?=\n-{3,}\n)|(?=\n\d+\.\s)/);

    for (const section of sections) {
      const listing = this.parseListingSection(section, config);
      if (listing) {
        listings.push(listing);
      }
    }

    return listings;
  }

  private parseListingSection(
    section: string,
    config: DirectorySourceConfig
  ): DirectoryListing | null {
    if (section.length < 30) return null;

    // Extract company name
    const nameMatch =
      section.match(/^#{1,4}\s*(.+)$/m) ||
      section.match(/\*\*(.+?)\*\*/) ||
      section.match(/^(\d+\.\s*)?([A-Z][A-Za-z\s&]+(?:Ltd|Limited|Plc|Nigeria)?)/m);

    const companyName = nameMatch
      ? (nameMatch[2] || nameMatch[1]).trim().replace(/^\d+\.\s*/, '')
      : '';

    if (!companyName || companyName.length < 3 || companyName.length > 100) return null;

    // Skip if it's clearly not a company
    if (this.isNavigationOrHeader(companyName)) return null;

    // Extract phone
    const phoneMatch =
      section.match(/(?:\+234|0)[789]\d{9}/g) ||
      section.match(/\+234\s*[789]\d{2}\s*\d{3}\s*\d{4}/g);

    // Extract email
    const emailMatch = section.match(/[\w.-]+@[\w.-]+\.\w{2,}/);

    // Extract website
    const websiteMatch =
      section.match(/(?:website|web)[:\s]*(https?:\/\/[^\s\n]+)/i) ||
      section.match(/\[(?:visit|website)\]\((https?:\/\/[^\)]+)\)/i);

    // Extract location
    const locationMatch =
      section.match(/(?:location|address|based in)[:\s]+([^\n]+)/i) ||
      section.match(/(Lagos|Abuja|Kano|Port Harcourt|Nigeria)/i);

    // Extract category
    const categoryMatch =
      section.match(/(?:category|industry|sector)[:\s]+([^\n]+)/i) ||
      section.match(/(logistics|haulage|transport|freight|courier)/i);

    // Extract address
    const addressMatch = section.match(
      /(?:address|location)[:\s]+(.+?(?:Street|Road|Avenue|Close|Estate)[^\n]*)/i
    );

    // Generate ID
    const id = `dir-${config.name.toLowerCase()}-${companyName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 20)}-${Date.now()}`;

    return {
      id,
      companyName,
      category: categoryMatch ? categoryMatch[1].trim() : 'Logistics',
      location: locationMatch ? locationMatch[1].trim() : 'Nigeria',
      phone: phoneMatch ? phoneMatch[0].replace(/\s/g, '') : undefined,
      email: emailMatch
        ? emailMatch[0].toLowerCase().includes('example')
          ? undefined
          : emailMatch[0]
        : undefined,
      website: websiteMatch ? websiteMatch[1] : undefined,
      address: addressMatch ? addressMatch[1].trim() : undefined,
      description: section.slice(0, 500),
      source: config.name,
      sourceUrl: config.searchUrl || config.baseUrl,
      scrapedAt: new Date(),
    };
  }

  private isNavigationOrHeader(text: string): boolean {
    const navPatterns = [
      'home',
      'about',
      'contact',
      'services',
      'menu',
      'search',
      'login',
      'register',
      'categories',
      'all listings',
      'view all',
      'see more',
    ];

    const textLower = text.toLowerCase().trim();
    return navPatterns.some((pattern) => textLower === pattern || textLower.startsWith(pattern + ' '));
  }

  private isFleetRelated(listing: DirectoryListing): boolean {
    const searchText =
      `${listing.companyName} ${listing.category} ${listing.description || ''}`.toLowerCase();

    return FLEET_KEYWORDS.some((keyword) => searchText.includes(keyword));
  }

  private deduplicateListings(listings: DirectoryListing[]): DirectoryListing[] {
    const seen = new Set<string>();
    return listings.filter((listing) => {
      const key = listing.companyName.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
