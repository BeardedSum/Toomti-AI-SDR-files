/**
 * Job Board Scraper
 *
 * Generic job board scraper supporting multiple Nigerian job sites.
 * Detects fleet/logistics hiring signals.
 */

import { logger } from '@/utils/logger';
import { Crawl4AIClient } from '../crawl4ai';
import {
  JobPost,
  JobBoardConfig,
  SignalSourceType,
  ScrapedContent,
  FLEET_KEYWORDS,
  NIGERIAN_LOCATIONS,
} from '../types';

/**
 * Pre-configured job board sources
 */
const JOB_BOARD_CONFIGS: Record<string, JobBoardConfig> = {
  jobberman: {
    name: 'Jobberman',
    baseUrl: 'https://www.jobberman.com',
    searchUrl: 'https://www.jobberman.com/jobs?q={{query}}&l={{location}}',
    selectors: {
      jobCard: '.job-card, .job-listing',
      title: '.job-title, h2 a',
      company: '.company-name, .employer-name',
      location: '.job-location, .location',
      link: 'a[href*="/jobs/"]',
      description: '.job-description',
      postedDate: '.posted-date, time',
    },
    rateLimit: 1, // 1 request per second
  },
  myjobmag: {
    name: 'MyJobMag',
    baseUrl: 'https://www.myjobmag.com',
    searchUrl: 'https://www.myjobmag.com/search?q={{query}}',
    selectors: {
      jobCard: '.job-card, .job-item',
      title: '.job-title, h3 a',
      company: '.company-name',
      location: '.location',
      link: 'a[href*="/job/"]',
      description: '.job-desc',
      postedDate: '.date',
    },
    rateLimit: 1,
  },
  linkedin: {
    name: 'LinkedIn Jobs',
    baseUrl: 'https://www.linkedin.com',
    searchUrl:
      'https://www.linkedin.com/jobs/search/?keywords={{query}}&location={{location}}&f_C=Nigeria',
    selectors: {
      jobCard: '.job-card-container, .jobs-search-results__list-item',
      title: '.job-card-list__title, .base-search-card__title',
      company: '.job-card-container__company-name, .base-search-card__subtitle',
      location: '.job-card-container__metadata-item, .job-search-card__location',
      link: 'a[href*="/jobs/"]',
      description: '.job-card-search__description',
      postedDate: '.job-card-container__footer-item, time',
    },
    rateLimit: 2, // More conservative for LinkedIn
  },
};

/**
 * Job Board Scraper Class
 */
export class JobBoardScraper {
  private crawler: Crawl4AIClient;

  constructor(crawler: Crawl4AIClient) {
    this.crawler = crawler;
  }

  /**
   * Scrape any job board with config
   */
  async scrapeJobBoard(config: JobBoardConfig, keywords: string[]): Promise<JobPost[]> {
    logger.info({ board: config.name, keywords }, 'JobBoardScraper.scrapeJobBoard started');

    const jobs: JobPost[] = [];

    try {
      for (const keyword of keywords) {
        const searchUrl = config.searchUrl
          .replace('{{query}}', encodeURIComponent(keyword))
          .replace('{{location}}', 'Nigeria');

        const content = await this.crawler.scrapeToMarkdown(searchUrl, {
          waitFor: config.selectors.jobCard,
          timeout: 30000,
        });

        const parsedJobs = this.parseJobListings(content, config);
        jobs.push(...parsedJobs);

        // Rate limiting
        await this.sleep(1000 / config.rateLimit);
      }

      // Filter for fleet/logistics relevant jobs
      const fleetJobs = jobs.filter((job) => this.isFleetRelated(job));

      logger.info(
        { board: config.name, total: jobs.length, fleetRelated: fleetJobs.length },
        'JobBoardScraper.scrapeJobBoard completed'
      );

      return fleetJobs;
    } catch (error) {
      logger.error({ error, board: config.name }, 'JobBoardScraper.scrapeJobBoard failed');
      return [];
    }
  }

  /**
   * Scrape Jobberman
   */
  async scrapeJobberman(keywords: string[]): Promise<JobPost[]> {
    const config = JOB_BOARD_CONFIGS.jobberman;
    return this.scrapeJobBoard(config, keywords);
  }

  /**
   * Scrape MyJobMag
   */
  async scrapeMyJobMag(keywords: string[]): Promise<JobPost[]> {
    const config = JOB_BOARD_CONFIGS.myjobmag;
    return this.scrapeJobBoard(config, keywords);
  }

  /**
   * Scrape LinkedIn Jobs (requires authentication)
   */
  async scrapeLinkedInJobs(keywords: string[]): Promise<JobPost[]> {
    const config = JOB_BOARD_CONFIGS.linkedin;
    // Note: LinkedIn requires authentication, this is a placeholder
    logger.warn('LinkedIn scraping requires authentication - using limited access');
    return this.scrapeJobBoard(config, keywords);
  }

  /**
   * Search across all configured job boards
   */
  async searchAllBoards(keywords: string[]): Promise<JobPost[]> {
    logger.info({ keywords }, 'JobBoardScraper.searchAllBoards started');

    const results = await Promise.allSettled([
      this.scrapeJobberman(keywords),
      this.scrapeMyJobMag(keywords),
      // this.scrapeLinkedInJobs(keywords), // Disabled until auth is set up
    ]);

    const allJobs: JobPost[] = [];
    for (const result of results) {
      if (result.status === 'fulfilled') {
        allJobs.push(...result.value);
      }
    }

    // Deduplicate by company + title
    const unique = this.deduplicateJobs(allJobs);

    logger.info(
      { total: allJobs.length, unique: unique.length },
      'JobBoardScraper.searchAllBoards completed'
    );

    return unique;
  }

  /**
   * Parse job listings from scraped markdown content
   */
  private parseJobListings(content: ScrapedContent, config: JobBoardConfig): JobPost[] {
    const jobs: JobPost[] = [];
    const markdown = content.markdown;

    // Split by common job separators
    const sections = markdown.split(/(?=#{1,3}\s)|(?=\*\*Job\s)|(?=\n-{3,}\n)/);

    for (const section of sections) {
      const job = this.parseJobSection(section, config.name, content.url);
      if (job && job.title && job.company) {
        jobs.push(job);
      }
    }

    return jobs;
  }

  /**
   * Parse individual job section from markdown
   */
  private parseJobSection(
    section: string,
    source: string,
    baseUrl: string
  ): Partial<JobPost> | null {
    if (section.length < 50) return null; // Too short to be a job

    const lines = section.split('\n').filter((l) => l.trim());
    if (lines.length < 2) return null;

    // Extract title (usually first heading or bold text)
    const titleMatch =
      section.match(/^#{1,3}\s*(.+)$/m) || section.match(/\*\*(.+?)\*\*/) || section.match(/^(.+)$/m);
    const title = titleMatch ? titleMatch[1].trim() : '';

    // Extract company (look for "at", "by", or company patterns)
    const companyMatch =
      section.match(/(?:at|by|@|company[:\s]+)([^|\n]+)/i) ||
      section.match(/\*([A-Z][a-zA-Z\s&]+(?:Ltd|Limited|Plc|Nigeria)?)\*/);
    const company = companyMatch ? companyMatch[1].trim() : '';

    // Extract location
    const locationMatch =
      section.match(/(?:location|based in|lagos|abuja|kano|port harcourt)[:\s]*([^|\n]+)/i) ||
      section.match(/([A-Z][a-z]+,?\s*Nigeria)/);
    const location = locationMatch ? locationMatch[1].trim() : 'Nigeria';

    // Extract link if present
    const linkMatch = section.match(/\[.*?\]\(([^)]+)\)/) || section.match(/(https?:\/\/[^\s]+)/);
    const url = linkMatch ? linkMatch[1] : baseUrl;

    // Generate ID
    const id = this.generateJobId(title, company, source);

    return {
      id,
      url,
      title,
      company,
      location,
      description: section.slice(0, 1000), // Truncate description
      source,
    };
  }

  /**
   * Check if job is fleet/logistics related
   */
  private isFleetRelated(job: Partial<JobPost>): boolean {
    const searchText = `${job.title} ${job.company} ${job.description}`.toLowerCase();

    // Check for fleet keywords
    const hasFleetKeyword = FLEET_KEYWORDS.some((keyword) => searchText.includes(keyword));

    // Check for Nigerian location
    const isNigerian = NIGERIAN_LOCATIONS.some((loc) => searchText.includes(loc));

    return hasFleetKeyword && isNigerian;
  }

  /**
   * Deduplicate jobs by company + title
   */
  private deduplicateJobs(jobs: JobPost[]): JobPost[] {
    const seen = new Set<string>();
    return jobs.filter((job) => {
      const key = `${job.company.toLowerCase()}-${job.title.toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /**
   * Generate unique job ID
   */
  private generateJobId(title: string, company: string, source: string): string {
    const hash = `${title}-${company}-${source}`
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .slice(0, 20);
    return `job-${source}-${hash}-${Date.now()}`;
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

/**
 * Default fleet/logistics search keywords
 */
export const DEFAULT_FLEET_KEYWORDS = [
  'fleet manager',
  'logistics manager',
  'transport manager',
  'operations manager logistics',
  'dispatch manager',
  'haulage manager',
  'driver manager',
  'fleet coordinator',
  'vehicle tracking',
  'telematics',
];
