/**
 * Crawl4AI Client
 *
 * Core wrapper for Crawl4AI web scraping with markdown output.
 * Provides rate limiting, retries, and batch processing.
 */

import { logger } from '@/utils/logger';
import {
  ScrapedContent,
  CrawlOptions,
  BatchCrawlOptions,
  SearchResult,
  SignalSourceType,
} from './types';

/**
 * Default crawl options
 */
const DEFAULT_OPTIONS: CrawlOptions = {
  outputFormat: 'markdown',
  timeout: 30000,
  javascript: true,
};

/**
 * Sleep utility for rate limiting
 */
const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Crawl4AI Client for web scraping
 *
 * Note: This is a TypeScript wrapper that will call the Python Crawl4AI service.
 * In production, this would communicate with a Python microservice running Crawl4AI.
 * For now, it uses fetch with basic scraping capabilities.
 */
export class Crawl4AIClient {
  private baseUrl: string;
  private defaultTimeout: number;

  constructor(options?: { baseUrl?: string; timeout?: number }) {
    // In production, this would be the Crawl4AI Python service URL
    this.baseUrl = options?.baseUrl || process.env.CRAWL4AI_SERVICE_URL || 'http://localhost:8000';
    this.defaultTimeout = options?.timeout || 30000;
  }

  /**
   * Scrape a URL and return markdown content
   */
  async scrapeToMarkdown(url: string, options?: CrawlOptions): Promise<ScrapedContent> {
    const opts = { ...DEFAULT_OPTIONS, ...options };
    logger.info({ url, options: opts }, 'Crawl4AIClient.scrapeToMarkdown started');

    try {
      // Try to use Crawl4AI service if available
      const serviceAvailable = await this.checkService();

      if (serviceAvailable) {
        return this.scrapeViaService(url, opts);
      }

      // Fallback to basic fetch-based scraping
      return this.scrapeFallback(url, opts);
    } catch (error) {
      logger.error({ error, url }, 'Crawl4AIClient.scrapeToMarkdown failed');
      throw error;
    }
  }

  /**
   * Scrape with CSS selectors for structured extraction
   */
  async scrapeWithSelectors<T extends Record<string, unknown>>(
    url: string,
    selectors: Record<string, string>,
    options?: CrawlOptions
  ): Promise<T> {
    const opts = { ...DEFAULT_OPTIONS, ...options, extract: selectors };
    logger.info({ url, selectors: Object.keys(selectors) }, 'Crawl4AIClient.scrapeWithSelectors');

    try {
      const serviceAvailable = await this.checkService();

      if (serviceAvailable) {
        const response = await fetch(`${this.baseUrl}/extract`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url, selectors, options: opts }),
          signal: AbortSignal.timeout(opts.timeout || this.defaultTimeout),
        });

        if (!response.ok) {
          throw new Error(`Crawl4AI service error: ${response.status}`);
        }

        return (await response.json()) as T;
      }

      // Fallback: return empty object for selectors
      logger.warn({ url }, 'Crawl4AI service unavailable, selector extraction not available');
      return {} as T;
    } catch (error) {
      logger.error({ error, url }, 'Crawl4AIClient.scrapeWithSelectors failed');
      throw error;
    }
  }

  /**
   * Batch scrape multiple URLs with rate limiting
   */
  async scrapeBatch(urls: string[], options?: BatchCrawlOptions): Promise<ScrapedContent[]> {
    const { rateLimit = 1000, concurrency = 3, retries = 2, onProgress } = options || {};

    logger.info(
      { urlCount: urls.length, rateLimit, concurrency },
      'Crawl4AIClient.scrapeBatch started'
    );

    const results: ScrapedContent[] = [];
    const failed: string[] = [];

    // Process URLs in batches based on concurrency
    for (let i = 0; i < urls.length; i += concurrency) {
      const batch = urls.slice(i, i + concurrency);

      const batchResults = await Promise.allSettled(
        batch.map((url) => this.scrapeWithRetry(url, options, retries))
      );

      for (let j = 0; j < batchResults.length; j++) {
        const result = batchResults[j];
        if (result.status === 'fulfilled') {
          results.push(result.value);
        } else {
          failed.push(batch[j]);
          logger.warn({ url: batch[j], error: result.reason }, 'Batch scrape failed for URL');
        }
      }

      // Progress callback
      if (onProgress) {
        onProgress(Math.min(i + concurrency, urls.length), urls.length);
      }

      // Rate limiting between batches
      if (i + concurrency < urls.length) {
        await sleep(rateLimit);
      }
    }

    logger.info(
      { success: results.length, failed: failed.length },
      'Crawl4AIClient.scrapeBatch completed'
    );

    return results;
  }

  /**
   * Search and scrape - performs search engine query and scrapes results
   */
  async searchAndScrape(
    query: string,
    options?: { limit?: number; searchEngine?: 'google' | 'bing' }
  ): Promise<SearchResult[]> {
    const { limit = 10, searchEngine = 'google' } = options || {};
    logger.info({ query, searchEngine, limit }, 'Crawl4AIClient.searchAndScrape started');

    try {
      const serviceAvailable = await this.checkService();

      if (serviceAvailable) {
        const response = await fetch(`${this.baseUrl}/search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query, engine: searchEngine, limit }),
          signal: AbortSignal.timeout(this.defaultTimeout),
        });

        if (!response.ok) {
          throw new Error(`Search service error: ${response.status}`);
        }

        return (await response.json()) as SearchResult[];
      }

      // Fallback: Use Google search URL construction
      // Note: This is a placeholder - real implementation would need proper search API
      logger.warn('Search service unavailable, returning empty results');
      return [];
    } catch (error) {
      logger.error({ error, query }, 'Crawl4AIClient.searchAndScrape failed');
      return [];
    }
  }

  /**
   * Check if Crawl4AI service is available
   */
  private async checkService(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/health`, {
        signal: AbortSignal.timeout(5000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Scrape via Crawl4AI service
   */
  private async scrapeViaService(url: string, options: CrawlOptions): Promise<ScrapedContent> {
    const response = await fetch(`${this.baseUrl}/crawl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, options }),
      signal: AbortSignal.timeout(options.timeout || this.defaultTimeout),
    });

    if (!response.ok) {
      throw new Error(`Crawl4AI service error: ${response.status}`);
    }

    const data = await response.json();

    return {
      url,
      markdown: data.markdown || data.content || '',
      title: data.title || this.extractTitleFromUrl(url),
      scrapedAt: new Date(),
      sourceType: this.inferSourceType(url),
      metadata: data.metadata,
    };
  }

  /**
   * Fallback scraping using basic fetch
   */
  private async scrapeFallback(url: string, options: CrawlOptions): Promise<ScrapedContent> {
    logger.info({ url }, 'Using fallback scraping');

    const response = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        ...options.headers,
      },
      signal: AbortSignal.timeout(options.timeout || this.defaultTimeout),
    });

    if (!response.ok) {
      throw new Error(`HTTP error: ${response.status} ${response.statusText}`);
    }

    const html = await response.text();
    const markdown = this.htmlToBasicMarkdown(html);
    const title = this.extractTitle(html);

    return {
      url,
      markdown,
      title,
      scrapedAt: new Date(),
      sourceType: this.inferSourceType(url),
    };
  }

  /**
   * Scrape with retry logic
   */
  private async scrapeWithRetry(
    url: string,
    options: CrawlOptions | undefined,
    retries: number
  ): Promise<ScrapedContent> {
    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await this.scrapeToMarkdown(url, options);
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        if (attempt < retries) {
          await sleep(1000 * (attempt + 1)); // Exponential backoff
        }
      }
    }

    throw lastError || new Error(`Failed to scrape ${url} after ${retries} retries`);
  }

  /**
   * Basic HTML to Markdown conversion
   */
  private htmlToBasicMarkdown(html: string): string {
    // Remove script and style tags
    let text = html.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
    text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');

    // Convert common HTML elements
    text = text.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '\n# $1\n');
    text = text.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '\n## $1\n');
    text = text.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '\n### $1\n');
    text = text.replace(/<h4[^>]*>([\s\S]*?)<\/h4>/gi, '\n#### $1\n');
    text = text.replace(/<p[^>]*>([\s\S]*?)<\/p>/gi, '\n$1\n');
    text = text.replace(/<br\s*\/?>/gi, '\n');
    text = text.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n');
    text = text.replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)');
    text = text.replace(/<strong[^>]*>([\s\S]*?)<\/strong>/gi, '**$1**');
    text = text.replace(/<b[^>]*>([\s\S]*?)<\/b>/gi, '**$1**');
    text = text.replace(/<em[^>]*>([\s\S]*?)<\/em>/gi, '*$1*');
    text = text.replace(/<i[^>]*>([\s\S]*?)<\/i>/gi, '*$1*');

    // Remove remaining HTML tags
    text = text.replace(/<[^>]+>/g, '');

    // Decode HTML entities
    text = text.replace(/&nbsp;/g, ' ');
    text = text.replace(/&amp;/g, '&');
    text = text.replace(/&lt;/g, '<');
    text = text.replace(/&gt;/g, '>');
    text = text.replace(/&quot;/g, '"');

    // Clean up whitespace
    text = text.replace(/\n{3,}/g, '\n\n');
    text = text.trim();

    return text;
  }

  /**
   * Extract title from HTML
   */
  private extractTitle(html: string): string {
    const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (match) {
      return match[1].trim().replace(/\s+/g, ' ');
    }
    return '';
  }

  /**
   * Extract title from URL as fallback
   */
  private extractTitleFromUrl(url: string): string {
    try {
      const urlObj = new URL(url);
      return urlObj.hostname + urlObj.pathname;
    } catch {
      return url;
    }
  }

  /**
   * Infer source type from URL
   */
  private inferSourceType(url: string): SignalSourceType {
    const urlLower = url.toLowerCase();

    if (
      urlLower.includes('jobberman') ||
      urlLower.includes('myjobmag') ||
      urlLower.includes('careers') ||
      urlLower.includes('jobs')
    ) {
      return SignalSourceType.JOB_POST;
    }

    if (urlLower.includes('linkedin.com')) {
      if (urlLower.includes('/jobs/')) {
        return SignalSourceType.LINKEDIN_JOB;
      }
      if (urlLower.includes('/in/')) {
        return SignalSourceType.LINKEDIN_PROFILE;
      }
      if (urlLower.includes('/posts/')) {
        return SignalSourceType.LINKEDIN_POST;
      }
      return SignalSourceType.LINKEDIN_PROFILE;
    }

    if (
      urlLower.includes('news') ||
      urlLower.includes('nairametrics') ||
      urlLower.includes('businessday') ||
      urlLower.includes('guardian') ||
      urlLower.includes('punch')
    ) {
      return SignalSourceType.NEWS_ARTICLE;
    }

    if (urlLower.includes('google.com/search')) {
      return SignalSourceType.GOOGLE_NEWS;
    }

    return SignalSourceType.COMPANY_WEBSITE;
  }
}

/**
 * Singleton instance for convenience
 */
export const crawl4ai = new Crawl4AIClient();
