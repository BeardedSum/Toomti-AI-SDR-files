/**
 * News Source Scraper
 *
 * Aggregates news from Nigerian business/logistics sources.
 * Detects company mentions, expansions, problems, and leadership changes.
 */

import { logger } from '@/utils/logger';
import { Crawl4AIClient } from '../crawl4ai';
import {
  NewsArticle,
  NewsSourceConfig,
  SignalSourceType,
  FLEET_KEYWORDS,
  NIGERIAN_LOCATIONS,
} from '../types';

/**
 * Pre-configured news sources
 */
const NEWS_SOURCE_CONFIGS: Record<string, NewsSourceConfig> = {
  nairametrics: {
    name: 'Nairametrics',
    baseUrl: 'https://nairametrics.com',
    searchUrl: 'https://nairametrics.com/?s={{query}}',
    selectors: {
      article: 'article, .post',
      title: 'h2 a, .entry-title',
      date: 'time, .date',
      content: '.entry-content, .post-content',
    },
  },
  businessday: {
    name: 'BusinessDay',
    baseUrl: 'https://businessday.ng',
    searchUrl: 'https://businessday.ng/?s={{query}}',
    selectors: {
      article: 'article, .post-item',
      title: 'h2 a, .post-title',
      date: 'time, .date',
      content: '.entry-content',
    },
  },
  guardian: {
    name: 'Guardian Nigeria',
    baseUrl: 'https://guardian.ng',
    searchUrl: 'https://guardian.ng/?s={{query}}',
    selectors: {
      article: 'article',
      title: 'h2 a',
      date: 'time',
      content: '.entry-content',
    },
  },
  punch: {
    name: 'Punch Nigeria',
    baseUrl: 'https://punchng.com',
    searchUrl: 'https://punchng.com/?s={{query}}',
    selectors: {
      article: 'article',
      title: 'h2 a',
      date: 'time',
      content: '.entry-content',
    },
  },
  googleNews: {
    name: 'Google News',
    baseUrl: 'https://news.google.com',
    searchUrl:
      'https://news.google.com/search?q={{query}}%20Nigeria&hl=en-NG&gl=NG&ceid=NG%3Aen',
    selectors: {
      article: 'article',
      title: 'h3, h4',
      date: 'time',
      content: '.body',
    },
  },
};

/**
 * News Scraper Class
 */
export class NewsScraper {
  private crawler: Crawl4AIClient;

  constructor(crawler: Crawl4AIClient) {
    this.crawler = crawler;
  }

  /**
   * Scrape Google News for fleet/logistics news
   */
  async scrapeGoogleNews(query: string, options?: { days?: number }): Promise<NewsArticle[]> {
    const { days = 7 } = options || {};
    const config = NEWS_SOURCE_CONFIGS.googleNews;

    logger.info({ query, days }, 'NewsScraper.scrapeGoogleNews started');

    try {
      // Add time filter to query
      const dateFilter = `after:${this.getDateString(days)}`;
      const fullQuery = `${query} ${dateFilter}`;
      const searchUrl = config.searchUrl.replace('{{query}}', encodeURIComponent(fullQuery));

      const content = await this.crawler.scrapeToMarkdown(searchUrl, {
        timeout: 30000,
      });

      const articles = this.parseNewsArticles(content.markdown, config.name, searchUrl);

      logger.info({ count: articles.length }, 'NewsScraper.scrapeGoogleNews completed');
      return articles;
    } catch (error) {
      logger.error({ error, query }, 'NewsScraper.scrapeGoogleNews failed');
      return [];
    }
  }

  /**
   * Scrape Nairametrics
   */
  async scrapeNairametrics(keywords: string[]): Promise<NewsArticle[]> {
    return this.scrapeNewsSource('nairametrics', keywords);
  }

  /**
   * Scrape BusinessDay
   */
  async scrapeBusinessDay(keywords: string[]): Promise<NewsArticle[]> {
    return this.scrapeNewsSource('businessday', keywords);
  }

  /**
   * Scrape Guardian Nigeria
   */
  async scrapeGuardianNG(keywords: string[]): Promise<NewsArticle[]> {
    return this.scrapeNewsSource('guardian', keywords);
  }

  /**
   * Scrape a specific news source
   */
  private async scrapeNewsSource(
    sourceName: string,
    keywords: string[]
  ): Promise<NewsArticle[]> {
    const config = NEWS_SOURCE_CONFIGS[sourceName];
    if (!config) {
      logger.warn({ sourceName }, 'Unknown news source');
      return [];
    }

    logger.info({ source: config.name, keywords }, 'NewsScraper.scrapeNewsSource started');

    const articles: NewsArticle[] = [];

    try {
      for (const keyword of keywords) {
        const searchUrl = config.searchUrl?.replace('{{query}}', encodeURIComponent(keyword));
        if (!searchUrl) continue;

        const content = await this.crawler.scrapeToMarkdown(searchUrl, {
          timeout: 30000,
        });

        const parsed = this.parseNewsArticles(content.markdown, config.name, searchUrl);
        articles.push(...parsed);

        // Rate limiting
        await this.sleep(2000);
      }

      // Filter for fleet/logistics relevance
      const relevant = articles.filter((article) => this.isFleetRelated(article));

      logger.info(
        { source: config.name, total: articles.length, relevant: relevant.length },
        'NewsScraper.scrapeNewsSource completed'
      );

      return relevant;
    } catch (error) {
      logger.error({ error, source: config.name }, 'NewsScraper.scrapeNewsSource failed');
      return [];
    }
  }

  /**
   * Aggregate news from all sources
   */
  async aggregateNews(keywords: string[]): Promise<NewsArticle[]> {
    logger.info({ keywords }, 'NewsScraper.aggregateNews started');

    // Fleet-specific keywords for news search
    const newsKeywords = [
      ...keywords,
      'fleet operator Nigeria',
      'logistics company Nigeria',
      'transport company Lagos',
      'haulage business Nigeria',
      'delivery company Nigeria',
    ];

    const results = await Promise.allSettled([
      this.scrapeGoogleNews(newsKeywords.join(' OR '), { days: 14 }),
      this.scrapeNairametrics(newsKeywords.slice(0, 3)),
      this.scrapeBusinessDay(newsKeywords.slice(0, 3)),
    ]);

    const allArticles: NewsArticle[] = [];
    for (const result of results) {
      if (result.status === 'fulfilled') {
        allArticles.push(...result.value);
      }
    }

    // Deduplicate by title
    const unique = this.deduplicateArticles(allArticles);

    // Sort by date (newest first)
    unique.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());

    logger.info(
      { total: allArticles.length, unique: unique.length },
      'NewsScraper.aggregateNews completed'
    );

    return unique.slice(0, 50); // Limit to top 50
  }

  /**
   * Parse news articles from markdown content
   */
  private parseNewsArticles(
    markdown: string,
    source: string,
    sourceUrl: string
  ): NewsArticle[] {
    const articles: NewsArticle[] = [];

    // Split by headings or article separators
    const sections = markdown.split(/(?=#{1,3}\s)|(?=\*\*[A-Z])|(?=\n-{3,}\n)/);

    for (const section of sections) {
      const article = this.parseArticleSection(section, source, sourceUrl);
      if (article) {
        articles.push(article);
      }
    }

    return articles;
  }

  /**
   * Parse individual article section
   */
  private parseArticleSection(
    section: string,
    source: string,
    sourceUrl: string
  ): NewsArticle | null {
    if (section.length < 100) return null;

    const lines = section.split('\n').filter((l) => l.trim());
    if (lines.length < 2) return null;

    // Extract title
    const titleMatch =
      section.match(/^#{1,3}\s*(.+)$/m) ||
      section.match(/\*\*(.{10,100}?)\*\*/) ||
      section.match(/^([A-Z].{10,100})$/m);
    const title = titleMatch ? titleMatch[1].trim() : '';

    if (!title || title.length < 10) return null;

    // Extract URL
    const urlMatch = section.match(/\[.*?\]\(([^)]+)\)/) || section.match(/(https?:\/\/[^\s]+)/);
    const url = urlMatch ? urlMatch[1] : sourceUrl;

    // Extract date
    const dateMatch =
      section.match(/(\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{4})/i) ||
      section.match(/(\d{4}-\d{2}-\d{2})/) ||
      section.match(/(yesterday|today|\d+\s+(?:hour|day|week)s?\s+ago)/i);
    const publishedAt = dateMatch ? this.parseDate(dateMatch[1]) : new Date();

    // Extract mentioned companies
    const mentionedCompanies = this.extractCompanyMentions(section);

    // Extract keywords
    const keywords = this.extractKeywords(section);

    // Generate ID
    const id = `news-${source.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    return {
      id,
      url,
      title,
      source,
      publishedAt,
      content: section.slice(0, 2000),
      mentionedCompanies,
      keywords,
    };
  }

  /**
   * Extract company mentions from text
   */
  private extractCompanyMentions(text: string): string[] {
    const companies: string[] = [];

    // Common Nigerian company suffixes
    const companyPatterns = [
      /([A-Z][a-zA-Z\s&]+(?:Ltd|Limited|Plc|Nigeria|Logistics|Haulage|Transport))/g,
      /([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,3})\s+(?:company|firm|business)/gi,
    ];

    for (const pattern of companyPatterns) {
      const matches = text.match(pattern) || [];
      companies.push(...matches.map((m) => m.trim()));
    }

    // Deduplicate
    return [...new Set(companies)].slice(0, 10);
  }

  /**
   * Extract keywords from text
   */
  private extractKeywords(text: string): string[] {
    const keywords: string[] = [];
    const textLower = text.toLowerCase();

    // Check for fleet keywords
    for (const keyword of FLEET_KEYWORDS) {
      if (textLower.includes(keyword)) {
        keywords.push(keyword);
      }
    }

    // Check for signal keywords
    const signalKeywords = [
      'expansion',
      'growth',
      'investment',
      'funding',
      'acquisition',
      'partnership',
      'contract',
      'layoff',
      'closure',
      'bankruptcy',
      'debt',
      'profit',
      'loss',
      'restructuring',
    ];

    for (const keyword of signalKeywords) {
      if (textLower.includes(keyword)) {
        keywords.push(keyword);
      }
    }

    return [...new Set(keywords)];
  }

  /**
   * Check if article is fleet/logistics related
   */
  private isFleetRelated(article: NewsArticle): boolean {
    const searchText =
      `${article.title} ${article.content} ${article.keywords.join(' ')}`.toLowerCase();

    const hasFleetKeyword = FLEET_KEYWORDS.some((keyword) => searchText.includes(keyword));
    const isNigerian = NIGERIAN_LOCATIONS.some((loc) => searchText.includes(loc));

    // Also include if any mentioned companies contain fleet keywords
    const companyHasFleetKeyword = article.mentionedCompanies.some((company) => {
      const companyLower = company.toLowerCase();
      return FLEET_KEYWORDS.some((kw) => companyLower.includes(kw));
    });

    return (hasFleetKeyword || companyHasFleetKeyword) && isNigerian;
  }

  /**
   * Parse date string to Date object
   */
  private parseDate(dateStr: string): Date {
    const str = dateStr.toLowerCase();

    if (str.includes('today')) {
      return new Date();
    }
    if (str.includes('yesterday')) {
      const d = new Date();
      d.setDate(d.getDate() - 1);
      return d;
    }

    const agoMatch = str.match(/(\d+)\s+(hour|day|week)s?\s+ago/);
    if (agoMatch) {
      const amount = parseInt(agoMatch[1]);
      const unit = agoMatch[2];
      const d = new Date();
      if (unit === 'hour') d.setHours(d.getHours() - amount);
      if (unit === 'day') d.setDate(d.getDate() - amount);
      if (unit === 'week') d.setDate(d.getDate() - amount * 7);
      return d;
    }

    // Try parsing standard date
    const parsed = new Date(dateStr);
    return isNaN(parsed.getTime()) ? new Date() : parsed;
  }

  /**
   * Get date string for Google News date filter
   */
  private getDateString(daysAgo: number): string {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return d.toISOString().split('T')[0];
  }

  /**
   * Deduplicate articles by title similarity
   */
  private deduplicateArticles(articles: NewsArticle[]): NewsArticle[] {
    const seen = new Set<string>();
    return articles.filter((article) => {
      // Normalize title for comparison
      const key = article.title
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 50);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
