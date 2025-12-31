/**
 * LinkedIn Scraper
 *
 * Extracts company and decision maker intelligence from LinkedIn.
 * Note: Requires authentication or Sales Navigator access for full functionality.
 */

import { logger } from '@/utils/logger';
import { config } from '@/config';
import { Crawl4AIClient } from '../crawl4ai';
import { LinkedInCompany, LinkedInPerson, JobPost, SignalSourceType } from '../types';

/**
 * LinkedIn Scraper Class
 *
 * Note: LinkedIn actively blocks scraping. This service is designed to work with:
 * 1. LinkedIn Sales Navigator API (requires subscription)
 * 2. Authenticated session cookies (limited, against ToS)
 * 3. Public data only (very limited)
 *
 * For production use, consider using official LinkedIn APIs or
 * third-party providers like Apollo.io or RocketReach.
 */
export class LinkedInScraper {
  private crawler: Crawl4AIClient;
  private cookie: string | undefined;

  constructor(crawler: Crawl4AIClient) {
    this.crawler = crawler;
    this.cookie = config.linkedinCookie;
  }

  /**
   * Check if LinkedIn access is configured
   */
  isConfigured(): boolean {
    return !!this.cookie;
  }

  /**
   * Get company profile from LinkedIn
   */
  async getCompanyProfile(companyUrl: string): Promise<LinkedInCompany | null> {
    logger.info({ companyUrl }, 'LinkedInScraper.getCompanyProfile started');

    if (!this.isConfigured()) {
      logger.warn('LinkedIn not configured - returning mock data');
      return this.mockCompanyProfile(companyUrl);
    }

    try {
      const content = await this.crawler.scrapeToMarkdown(companyUrl, {
        headers: {
          Cookie: this.cookie!,
        },
        timeout: 30000,
      });

      return this.parseCompanyProfile(content.markdown, companyUrl);
    } catch (error) {
      logger.error({ error, companyUrl }, 'LinkedInScraper.getCompanyProfile failed');
      return null;
    }
  }

  /**
   * Get company employees with optional title filter
   */
  async getCompanyEmployees(
    companyUrl: string,
    options?: { titles?: string[]; limit?: number }
  ): Promise<LinkedInPerson[]> {
    const { titles = [], limit = 20 } = options || {};
    logger.info({ companyUrl, titles }, 'LinkedInScraper.getCompanyEmployees started');

    if (!this.isConfigured()) {
      logger.warn('LinkedIn not configured - returning mock data');
      return this.mockEmployees(companyUrl, titles, limit);
    }

    try {
      // Construct people search URL
      const peopleUrl = this.buildPeopleSearchUrl(companyUrl, titles);

      const content = await this.crawler.scrapeToMarkdown(peopleUrl, {
        headers: {
          Cookie: this.cookie!,
        },
        timeout: 30000,
      });

      const employees = this.parseEmployeeList(content.markdown, companyUrl);
      return employees.slice(0, limit);
    } catch (error) {
      logger.error({ error, companyUrl }, 'LinkedInScraper.getCompanyEmployees failed');
      return [];
    }
  }

  /**
   * Find decision makers at a company
   */
  async findDecisionMakers(
    company: string,
    titles?: string[]
  ): Promise<LinkedInPerson[]> {
    const decisionMakerTitles = titles || [
      'CEO',
      'Managing Director',
      'MD',
      'COO',
      'Operations Director',
      'Fleet Manager',
      'Operations Manager',
      'Logistics Manager',
      'Transport Manager',
      'General Manager',
      'Founder',
      'Owner',
    ];

    logger.info({ company, titles: decisionMakerTitles }, 'LinkedInScraper.findDecisionMakers');

    if (!this.isConfigured()) {
      return this.mockDecisionMakers(company, decisionMakerTitles);
    }

    try {
      // Search for people with decision maker titles at the company
      const searchUrl = this.buildDecisionMakerSearchUrl(company, decisionMakerTitles);

      const content = await this.crawler.scrapeToMarkdown(searchUrl, {
        headers: {
          Cookie: this.cookie!,
        },
        timeout: 30000,
      });

      return this.parseEmployeeList(content.markdown, company);
    } catch (error) {
      logger.error({ error, company }, 'LinkedInScraper.findDecisionMakers failed');
      return [];
    }
  }

  /**
   * Get job postings from a company's LinkedIn page
   */
  async getCompanyJobs(companyUrl: string): Promise<JobPost[]> {
    logger.info({ companyUrl }, 'LinkedInScraper.getCompanyJobs started');

    try {
      // Construct jobs URL
      const jobsUrl = companyUrl.includes('/jobs')
        ? companyUrl
        : `${companyUrl.replace(/\/$/, '')}/jobs/`;

      const content = await this.crawler.scrapeToMarkdown(jobsUrl, {
        headers: this.isConfigured() ? { Cookie: this.cookie! } : {},
        timeout: 30000,
      });

      return this.parseJobListings(content.markdown, companyUrl);
    } catch (error) {
      logger.error({ error, companyUrl }, 'LinkedInScraper.getCompanyJobs failed');
      return [];
    }
  }

  /**
   * Search LinkedIn for companies matching criteria
   */
  async searchCompanies(
    query: string,
    options?: { industry?: string; location?: string; limit?: number }
  ): Promise<LinkedInCompany[]> {
    const { industry, location = 'Nigeria', limit = 20 } = options || {};
    logger.info({ query, industry, location }, 'LinkedInScraper.searchCompanies');

    if (!this.isConfigured()) {
      logger.warn('LinkedIn not configured - company search unavailable');
      return [];
    }

    try {
      const searchUrl = this.buildCompanySearchUrl(query, industry, location);

      const content = await this.crawler.scrapeToMarkdown(searchUrl, {
        headers: {
          Cookie: this.cookie!,
        },
        timeout: 30000,
      });

      return this.parseCompanySearchResults(content.markdown).slice(0, limit);
    } catch (error) {
      logger.error({ error, query }, 'LinkedInScraper.searchCompanies failed');
      return [];
    }
  }

  // Private parsing methods

  private parseCompanyProfile(markdown: string, url: string): LinkedInCompany | null {
    // Extract company details from LinkedIn page markdown
    const nameMatch =
      markdown.match(/^#\s*(.+)$/m) || markdown.match(/\*\*(.+?)\*\*\s*(?:on LinkedIn)?/);

    const name = nameMatch ? nameMatch[1].trim() : this.extractCompanyFromUrl(url);

    const descMatch =
      markdown.match(/about[\s\S]{0,30}([\s\S]{50,500}?)(?=\n#{1,3}|\n\n\n)/i) ||
      markdown.match(/overview[\s\S]{0,30}([\s\S]{50,300})/i);

    const employeeMatch =
      markdown.match(/(\d[\d,]+)\s*(?:employees|staff|people)/i) ||
      markdown.match(/company size[:\s]+(\d[\d,\-\s]+)/i);

    const industryMatch =
      markdown.match(/industry[:\s]+([^\n|]+)/i) ||
      markdown.match(/(?:in the|operates in)\s+([^\n.]+)\s+industry/i);

    const websiteMatch =
      markdown.match(/website[:\s]+(https?:\/\/[^\s\n]+)/i) ||
      markdown.match(/\[(?:website|visit)\]\((https?:\/\/[^\)]+)\)/i);

    return {
      url,
      name,
      description: descMatch ? descMatch[1].trim() : undefined,
      employeeCount: employeeMatch ? employeeMatch[1].replace(/,/g, '') : undefined,
      industry: industryMatch ? industryMatch[1].trim() : undefined,
      website: websiteMatch ? websiteMatch[1] : undefined,
    };
  }

  private parseEmployeeList(markdown: string, company: string): LinkedInPerson[] {
    const employees: LinkedInPerson[] = [];

    // Look for person entries in various formats
    const personPatterns = [
      /\*\*(.+?)\*\*\s*[-–|]\s*(.+?)\s*(?:at|@)\s*(.+?)(?:\n|$)/gi,
      /###?\s*(.+?)\n(?:.*?)(?:title|role)[:\s]+(.+?)(?:\n|$)/gi,
      /\[(.+?)\]\([^\)]+\/in\/[^\)]+\)\s*[-–|]\s*(.+)/gi,
    ];

    for (const pattern of personPatterns) {
      let match;
      while ((match = pattern.exec(markdown)) !== null) {
        employees.push({
          url: `https://linkedin.com/in/${match[1].toLowerCase().replace(/\s+/g, '-')}`,
          name: match[1].trim(),
          title: match[2].trim(),
          company: match[3]?.trim() || company,
        });
      }
    }

    return employees;
  }

  private parseJobListings(markdown: string, companyUrl: string): JobPost[] {
    const jobs: JobPost[] = [];
    const companyName = this.extractCompanyFromUrl(companyUrl);

    // Split by job separators
    const sections = markdown.split(/(?=#{1,3}\s)|(?=\*\*[A-Z])/);

    for (const section of sections) {
      if (section.length < 50) continue;

      const titleMatch = section.match(/^#{1,3}\s*(.+)$/m) || section.match(/\*\*(.+?)\*\*/);
      const locationMatch =
        section.match(/(?:location|based in)[:\s]+([^\n]+)/i) || section.match(/(Lagos|Abuja|Nigeria)/i);
      const linkMatch = section.match(/\[.*?\]\((https:\/\/[^\)]+jobs[^\)]+)\)/);

      if (titleMatch) {
        jobs.push({
          id: `li-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          url: linkMatch ? linkMatch[1] : companyUrl,
          title: titleMatch[1].trim(),
          company: companyName,
          location: locationMatch ? locationMatch[1].trim() : 'Nigeria',
          description: section.slice(0, 1000),
          source: 'linkedin',
        });
      }
    }

    return jobs;
  }

  private parseCompanySearchResults(markdown: string): LinkedInCompany[] {
    const companies: LinkedInCompany[] = [];

    // Look for company entries
    const companyPattern =
      /\*\*(.+?)\*\*[\s\S]{0,50}?(?:employees?|staff)[:\s]*(\d[\d,]*)/gi;

    let match;
    while ((match = companyPattern.exec(markdown)) !== null) {
      companies.push({
        url: `https://linkedin.com/company/${match[1].toLowerCase().replace(/\s+/g, '-')}`,
        name: match[1].trim(),
        employeeCount: match[2],
      });
    }

    return companies;
  }

  // URL builders

  private buildPeopleSearchUrl(companyUrl: string, titles: string[]): string {
    const companyId = this.extractCompanyIdFromUrl(companyUrl);
    const titleFilter = titles.join('%20OR%20');
    return `https://www.linkedin.com/search/results/people/?currentCompany=%5B%22${companyId}%22%5D&keywords=${encodeURIComponent(titleFilter)}`;
  }

  private buildDecisionMakerSearchUrl(company: string, titles: string[]): string {
    const query = `${company} ${titles.slice(0, 3).join(' OR ')}`;
    return `https://www.linkedin.com/search/results/people/?keywords=${encodeURIComponent(query)}&origin=GLOBAL_SEARCH_HEADER`;
  }

  private buildCompanySearchUrl(
    query: string,
    industry?: string,
    location?: string
  ): string {
    let url = `https://www.linkedin.com/search/results/companies/?keywords=${encodeURIComponent(query)}`;
    if (location) {
      url += `&geoUrn=${encodeURIComponent(location)}`;
    }
    return url;
  }

  // Helper methods

  private extractCompanyFromUrl(url: string): string {
    const match = url.match(/company\/([^\/\?]+)/);
    if (match) {
      return match[1]
        .replace(/-/g, ' ')
        .split(' ')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    }
    return 'Unknown Company';
  }

  private extractCompanyIdFromUrl(url: string): string {
    const match = url.match(/company\/([^\/\?]+)/);
    return match ? match[1] : '';
  }

  // Mock data methods for development

  private mockCompanyProfile(url: string): LinkedInCompany {
    const name = this.extractCompanyFromUrl(url);
    return {
      url,
      name,
      description: `${name} is a logistics and fleet management company operating in Nigeria.`,
      industry: 'Logistics & Transportation',
      employeeCount: '50-100',
      headquarters: 'Lagos, Nigeria',
    };
  }

  private mockEmployees(
    companyUrl: string,
    titles: string[],
    limit: number
  ): LinkedInPerson[] {
    const company = this.extractCompanyFromUrl(companyUrl);
    const nigerianNames = [
      { first: 'Chukwu', last: 'Emeka' },
      { first: 'Adebayo', last: 'Ojo' },
      { first: 'Fatima', last: 'Ibrahim' },
      { first: 'Oluwaseun', last: 'Adeyemi' },
      { first: 'Mohammed', last: 'Suleiman' },
    ];

    const defaultTitles = titles.length > 0 ? titles : ['Operations Manager', 'Fleet Manager'];

    return defaultTitles.slice(0, limit).map((title, i) => {
      const name = nigerianNames[i % nigerianNames.length];
      return {
        url: `https://linkedin.com/in/${name.first.toLowerCase()}-${name.last.toLowerCase()}`,
        name: `${name.first} ${name.last}`,
        title,
        company,
        location: 'Lagos, Nigeria',
      };
    });
  }

  private mockDecisionMakers(company: string, titles: string[]): LinkedInPerson[] {
    return this.mockEmployees(`https://linkedin.com/company/${company}`, titles, 5);
  }
}
