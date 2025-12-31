/**
 * Signal Intelligence Service
 *
 * Main orchestrator for multi-source signal detection.
 * Coordinates scrapers, detectors, and produces unified signal reports.
 */

import { logger } from '@/utils/logger';
import { Crawl4AIClient, crawl4ai } from './crawl4ai';
import { JobBoardScraper, DEFAULT_FLEET_KEYWORDS } from './sources/jobBoards';
import { NewsScraper } from './sources/news';
import { CompanyWebsiteScraper } from './sources/companyWebsites';
import { LinkedInScraper } from './sources/linkedin';
import { DirectoryScraper, DirectoryListing } from './sources/directories';
import { DistressDetector, distressDetector } from './detectors/distressDetector';
import { TechStackDetector, techStackDetector } from './detectors/techStackDetector';
import { FleetSizeDetector, fleetSizeDetector } from './detectors/fleetSizeDetector';
import { DecisionMakerDetector, decisionMakerDetector } from './detectors/decisionMakerDetector';
import {
  Signal,
  SignalReport,
  DailyReport,
  DetectionOptions,
  JobPost,
  NewsArticle,
  CompanyIntelligence,
  SignalSourceType,
} from './types';

// Re-export all types and utilities
export * from './types';
export { Crawl4AIClient, crawl4ai } from './crawl4ai';
export { JobBoardScraper, DEFAULT_FLEET_KEYWORDS } from './sources/jobBoards';
export { NewsScraper } from './sources/news';
export { CompanyWebsiteScraper } from './sources/companyWebsites';
export { LinkedInScraper } from './sources/linkedin';
export { DirectoryScraper } from './sources/directories';
export type { DirectoryListing } from './sources/directories';
export { DistressDetector, distressDetector } from './detectors/distressDetector';
export { TechStackDetector, techStackDetector } from './detectors/techStackDetector';
export { FleetSizeDetector, fleetSizeDetector } from './detectors/fleetSizeDetector';
export { DecisionMakerDetector, decisionMakerDetector } from './detectors/decisionMakerDetector';

/**
 * Comprehensive detection result
 */
export interface ComprehensiveReport extends SignalReport {
  jobs: JobPost[];
  news: NewsArticle[];
  companies: CompanyIntelligence[];
  directories: DirectoryListing[];
  summary: {
    totalSignals: number;
    highPriorityCount: number;
    newCompanies: number;
    topCategories: Array<{ category: string; count: number }>;
  };
}

/**
 * Signal Intelligence Service
 *
 * Main orchestrator that coordinates all signal detection across sources.
 */
export class SignalIntelligenceService {
  private crawler: Crawl4AIClient;
  private jobBoards: JobBoardScraper;
  private news: NewsScraper;
  private websites: CompanyWebsiteScraper;
  private linkedin: LinkedInScraper;
  private directories: DirectoryScraper;
  private distressDetector: DistressDetector;
  private techStackDetector: TechStackDetector;
  private fleetSizeDetector: FleetSizeDetector;
  private decisionMakerDetector: DecisionMakerDetector;

  constructor(crawler?: Crawl4AIClient) {
    this.crawler = crawler || crawl4ai;
    this.jobBoards = new JobBoardScraper(this.crawler);
    this.news = new NewsScraper(this.crawler);
    this.websites = new CompanyWebsiteScraper(this.crawler);
    this.linkedin = new LinkedInScraper(this.crawler);
    this.directories = new DirectoryScraper(this.crawler);
    this.distressDetector = distressDetector;
    this.techStackDetector = techStackDetector;
    this.fleetSizeDetector = fleetSizeDetector;
    this.decisionMakerDetector = decisionMakerDetector;
  }

  /**
   * Run comprehensive signal detection across all sources
   */
  async detectSignals(options: DetectionOptions): Promise<SignalReport> {
    const startTime = Date.now();
    logger.info({ options }, 'SignalIntelligenceService.detectSignals started');

    const signals: Signal[] = [];
    const sourcesScanned = {
      jobBoards: 0,
      news: 0,
      websites: 0,
      linkedIn: 0,
      directories: 0,
    };

    try {
      // Run source scrapers in parallel
      const [jobResults, newsResults, directoryResults] = await Promise.allSettled([
        options.includeJobs !== false ? this.jobBoards.searchAllBoards(options.keywords) : [],
        options.includeNews !== false ? this.news.aggregateNews(options.keywords) : [],
        options.includeDirectories ? this.directories.searchAllDirectories() : [],
      ]);

      // Process job posts
      if (jobResults.status === 'fulfilled') {
        const jobs = jobResults.value;
        sourcesScanned.jobBoards = jobs.length;

        for (const job of jobs) {
          const detected = await this.distressDetector.detectSignals(
            `${job.title}\n${job.description}`,
            SignalSourceType.JOB_POST
          );

          for (const signal of detected) {
            signal.sourceUrl = job.url;
            signal.companyName = job.company;
            signal.metadata = {
              ...signal.metadata,
              jobTitle: job.title,
              location: job.location,
            };
          }

          signals.push(...detected);
        }
      }

      // Process news articles
      if (newsResults.status === 'fulfilled') {
        const articles = newsResults.value;
        sourcesScanned.news = articles.length;

        for (const article of articles) {
          const detected = await this.distressDetector.detectSignals(
            `${article.title}\n${article.content}`,
            SignalSourceType.NEWS_ARTICLE
          );

          for (const signal of detected) {
            signal.sourceUrl = article.url;
            signal.metadata = {
              ...signal.metadata,
              articleTitle: article.title,
              source: article.source,
              publishedAt: article.publishedAt,
            };
          }

          signals.push(...detected);
        }
      }

      // Process directory listings
      if (directoryResults.status === 'fulfilled') {
        const listings = directoryResults.value;
        sourcesScanned.directories = listings.length;

        for (const listing of listings) {
          const detected = await this.distressDetector.detectSignals(
            `${listing.companyName}\n${listing.category}\n${listing.description || ''}`,
            SignalSourceType.INDUSTRY_DIRECTORY
          );

          for (const signal of detected) {
            signal.sourceUrl = listing.sourceUrl;
            signal.companyName = listing.companyName;
            signal.metadata = {
              ...signal.metadata,
              directory: listing.source,
              location: listing.location,
              phone: listing.phone,
              email: listing.email,
            };
          }

          signals.push(...detected);
        }
      }

      // Analyze specific company if domain provided
      if (options.companyDomain) {
        const companyIntel = await this.websites.analyzeCompany(options.companyDomain);
        sourcesScanned.websites = 1;

        const allContent = [
          companyIntel.companyName,
          companyIntel.description,
          ...companyIntel.services,
          ...companyIntel.locations,
        ].join(' ');

        const detected = await this.distressDetector.detectSignals(
          allContent,
          SignalSourceType.COMPANY_WEBSITE
        );

        for (const signal of detected) {
          signal.sourceUrl = `https://${options.companyDomain}`;
          signal.companyName = companyIntel.companyName;
          signal.companyDomain = options.companyDomain;
        }

        signals.push(...detected);
      }

      // Deduplicate signals
      const uniqueSignals = this.deduplicateSignals(signals);

      const duration = Date.now() - startTime;

      logger.info(
        { signalCount: uniqueSignals.length, duration, sourcesScanned },
        'SignalIntelligenceService.detectSignals completed'
      );

      return {
        signals: uniqueSignals,
        sourcesScanned,
        generatedAt: new Date(),
        duration,
      };
    } catch (error) {
      logger.error({ error }, 'SignalIntelligenceService.detectSignals failed');
      throw error;
    }
  }

  /**
   * Detect signals from job boards only
   */
  async detectFromJobBoards(keywords?: string[]): Promise<Signal[]> {
    const searchKeywords = keywords || DEFAULT_FLEET_KEYWORDS;
    const jobs = await this.jobBoards.searchAllBoards(searchKeywords);

    const signals: Signal[] = [];
    for (const job of jobs) {
      const detected = await this.distressDetector.detectSignals(
        `${job.title}\n${job.description}`,
        SignalSourceType.JOB_POST
      );
      signals.push(...detected);
    }

    return signals;
  }

  /**
   * Detect signals from news sources only
   */
  async detectFromNews(keywords?: string[]): Promise<Signal[]> {
    const searchKeywords = keywords || ['fleet', 'logistics', 'haulage', 'transport'];
    const articles = await this.news.aggregateNews(searchKeywords);

    const signals: Signal[] = [];
    for (const article of articles) {
      const detected = await this.distressDetector.detectSignals(
        `${article.title}\n${article.content}`,
        SignalSourceType.NEWS_ARTICLE
      );
      signals.push(...detected);
    }

    return signals;
  }

  /**
   * Analyze a specific company website
   */
  async detectFromCompanyWebsite(domain: string): Promise<{
    signals: Signal[];
    intelligence: CompanyIntelligence;
    techStack: ReturnType<TechStackDetector['detect']>;
    fleetSize: ReturnType<FleetSizeDetector['estimate']>;
    decisionMakers: ReturnType<DecisionMakerDetector['detect']>;
  }> {
    logger.info({ domain }, 'Analyzing company website');

    const intelligence = await this.websites.analyzeCompany(domain);

    const allContent = [
      intelligence.companyName,
      intelligence.description,
      ...intelligence.services,
      ...intelligence.contacts.map((c) => `${c.name} ${c.title}`),
    ].join(' ');

    const [signals, techStack, fleetSize, decisionMakers] = await Promise.all([
      this.distressDetector.detectSignals(allContent, SignalSourceType.COMPANY_WEBSITE),
      Promise.resolve(this.techStackDetector.detect(allContent)),
      Promise.resolve(this.fleetSizeDetector.estimate(allContent)),
      Promise.resolve(this.decisionMakerDetector.detect(allContent)),
    ]);

    return {
      signals,
      intelligence,
      techStack,
      fleetSize,
      decisionMakers,
    };
  }

  /**
   * Find decision makers at a company via LinkedIn
   */
  async detectFromLinkedIn(company: string): Promise<Signal[]> {
    if (!this.linkedin.isConfigured()) {
      logger.warn('LinkedIn not configured');
      return [];
    }

    const decisionMakers = await this.linkedin.findDecisionMakers(company);
    const signals: Signal[] = [];

    for (const dm of decisionMakers) {
      const content = `${dm.name} - ${dm.title} at ${dm.company}`;
      const detected = await this.distressDetector.detectSignals(
        content,
        SignalSourceType.LINKEDIN_PROFILE
      );
      signals.push(...detected);
    }

    return signals;
  }

  /**
   * Run daily detection for cron job
   */
  async runDailyDetection(): Promise<DailyReport> {
    logger.info('Running daily signal detection');

    const keywords = ['fleet manager', 'logistics', 'transport', 'haulage', 'dispatch'];
    const startTime = Date.now();

    const report = await this.detectSignals({
      keywords,
      includeJobs: true,
      includeNews: true,
      includeDirectories: true,
    });

    // Identify top signals (score > 70)
    const topSignals = report.signals
      .filter((s) => s.signalScore >= 70)
      .sort((a, b) => b.signalScore - a.signalScore)
      .slice(0, 10);

    // Count new companies
    const companyNames = new Set(report.signals.map((s) => s.companyName));

    const dailyReport: DailyReport = {
      ...report,
      date: new Date().toISOString().split('T')[0],
      newCompanies: companyNames.size,
      updatedCompanies: 0, // Would need persistence to track
      topSignals,
    };

    logger.info(
      {
        date: dailyReport.date,
        totalSignals: report.signals.length,
        topSignals: topSignals.length,
        newCompanies: dailyReport.newCompanies,
      },
      'Daily detection completed'
    );

    return dailyReport;
  }

  /**
   * Get comprehensive report with all data
   */
  async getComprehensiveReport(options: DetectionOptions): Promise<ComprehensiveReport> {
    const startTime = Date.now();
    logger.info({ options }, 'Generating comprehensive report');

    // Run all scrapers
    const [jobResults, newsResults, directoryResults] = await Promise.allSettled([
      options.includeJobs !== false ? this.jobBoards.searchAllBoards(options.keywords) : [],
      options.includeNews !== false ? this.news.aggregateNews(options.keywords) : [],
      options.includeDirectories ? this.directories.searchAllDirectories() : [],
    ]);

    const jobs = jobResults.status === 'fulfilled' ? jobResults.value : [];
    const news = newsResults.status === 'fulfilled' ? newsResults.value : [];
    const directories = directoryResults.status === 'fulfilled' ? directoryResults.value : [];

    // Get signal report
    const signalReport = await this.detectSignals(options);

    // Analyze specific companies if domains provided
    const companies: CompanyIntelligence[] = [];
    if (options.companyDomain) {
      const intel = await this.websites.analyzeCompany(options.companyDomain);
      companies.push(intel);
    }

    // Calculate summary stats
    const highPriorityCount = signalReport.signals.filter((s) => s.signalScore >= 70).length;

    const categoryCounts = new Map<string, number>();
    for (const signal of signalReport.signals) {
      const count = categoryCounts.get(signal.signalCategory) || 0;
      categoryCounts.set(signal.signalCategory, count + 1);
    }

    const topCategories = Array.from(categoryCounts.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      ...signalReport,
      jobs,
      news,
      companies,
      directories,
      summary: {
        totalSignals: signalReport.signals.length,
        highPriorityCount,
        newCompanies: new Set(signalReport.signals.map((s) => s.companyName)).size,
        topCategories,
      },
    };
  }

  // Private helper methods

  private deduplicateSignals(signals: Signal[]): Signal[] {
    const seen = new Map<string, Signal>();

    for (const signal of signals) {
      const key = `${signal.companyName.toLowerCase()}-${signal.signalCategory}`;
      const existing = seen.get(key);

      // Keep highest scoring signal
      if (!existing || signal.signalScore > existing.signalScore) {
        seen.set(key, signal);
      }
    }

    return Array.from(seen.values());
  }
}

/**
 * Singleton instance
 */
export const signalIntelligence = new SignalIntelligenceService();
