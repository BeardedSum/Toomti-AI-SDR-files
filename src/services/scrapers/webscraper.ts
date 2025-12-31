import { PlaywrightCrawler, Dataset } from 'crawlee';
import { logger } from '@/utils/logger';
import { SCRAPER_CONFIG } from '@/utils/constants';
import { sleep, retry } from '@/utils';
import { ExternalServiceError } from '@/utils/errors';

/**
 * Web scraper service using Crawlee/Playwright
 * Converts web pages to markdown for AI processing
 */
export class WebScraper {
  private static instance: WebScraper;

  private constructor() {}

  static getInstance(): WebScraper {
    if (!WebScraper.instance) {
      WebScraper.instance = new WebScraper();
    }
    return WebScraper.instance;
  }

  /**
   * Scrape a URL and return markdown content
   */
  async scrapeToMarkdown(url: string): Promise<string> {
    logger.info({ url }, 'Scraping URL');

    try {
      const result = await retry(
        async () => {
          const crawler = new PlaywrightCrawler({
            maxRequestsPerCrawl: 1,
            requestHandlerTimeoutSecs: SCRAPER_CONFIG.REQUEST_TIMEOUT_MS / 1000,
            headless: true,
            async requestHandler({ page, request }) {
              await page.waitForLoadState('domcontentloaded');

              // Extract main content
              const content = await page.evaluate(() => {
                // Remove unwanted elements
                const unwanted = document.querySelectorAll(
                  'script, style, nav, header, footer, aside, .ads, .advertisement'
                );
                unwanted.forEach((el) => el.remove());

                // Get main content
                const main =
                  document.querySelector('main') ||
                  document.querySelector('article') ||
                  document.querySelector('.content') ||
                  document.body;

                return main?.innerText || '';
              });

              await Dataset.pushData({
                url: request.url,
                content,
              });
            },
          });

          await crawler.run([url]);

          const dataset = await Dataset.open();
          const items = await dataset.getData();
          await dataset.drop();

          if (items.items.length === 0) {
            throw new Error('No content extracted');
          }

          return items.items[0].content as string;
        },
        {
          attempts: SCRAPER_CONFIG.RETRY_ATTEMPTS,
          delayMs: SCRAPER_CONFIG.RETRY_DELAY_MS,
          onRetry: (error, attempt) => {
            logger.warn({ url, error: error.message, attempt }, 'Scrape retry');
          },
        }
      );

      logger.info({ url, contentLength: result.length }, 'Scrape completed');
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ url, error: message }, 'Scrape failed');
      throw new ExternalServiceError('WebScraper', `Failed to scrape ${url}: ${message}`);
    }
  }

  /**
   * Scrape multiple URLs with rate limiting
   */
  async scrapeMultiple(
    urls: string[],
    delayMs: number = 1000
  ): Promise<Map<string, string>> {
    const results = new Map<string, string>();

    for (const url of urls) {
      try {
        const content = await this.scrapeToMarkdown(url);
        results.set(url, content);
      } catch (error) {
        logger.warn({ url }, 'Failed to scrape URL, continuing');
        results.set(url, '');
      }

      // Rate limiting
      if (urls.indexOf(url) < urls.length - 1) {
        await sleep(delayMs);
      }
    }

    return results;
  }

  /**
   * Extract company website URL from a page
   */
  async extractCompanyWebsite(pageContent: string): Promise<string | null> {
    // Look for common patterns
    const patterns = [
      /(?:website|site|url):\s*(https?:\/\/[^\s]+)/i,
      /(?:visit us at|our website):\s*(https?:\/\/[^\s]+)/i,
      /(https?:\/\/(?:www\.)?[a-zA-Z0-9-]+\.com\.ng)/i,
      /(https?:\/\/(?:www\.)?[a-zA-Z0-9-]+\.ng)/i,
    ];

    for (const pattern of patterns) {
      const match = pageContent.match(pattern);
      if (match) {
        return match[1];
      }
    }

    return null;
  }
}

export const webScraper = WebScraper.getInstance();
export default webScraper;
