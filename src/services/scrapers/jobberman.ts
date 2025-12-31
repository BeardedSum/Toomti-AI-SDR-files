import { PlaywrightCrawler, Dataset } from 'crawlee';
import { logger, logScraperActivity } from '@/utils/logger';
import { SCRAPER_CONFIG, JOB_BOARD_URLS, DEFAULT_SEARCH_KEYWORDS } from '@/utils/constants';
import { JobBoardSource, ScrapedJobPost } from '@/types/signals';
import { sleep } from '@/utils';
import { ExternalServiceError } from '@/utils/errors';

/**
 * Jobberman job board scraper
 * Scrapes fleet and logistics related job postings
 */
export class JobbermanScraper {
  private static instance: JobbermanScraper;
  private baseUrl = JOB_BOARD_URLS.JOBBERMAN.BASE;
  private searchUrl = JOB_BOARD_URLS.JOBBERMAN.SEARCH;

  private constructor() {}

  static getInstance(): JobbermanScraper {
    if (!JobbermanScraper.instance) {
      JobbermanScraper.instance = new JobbermanScraper();
    }
    return JobbermanScraper.instance;
  }

  /**
   * Scrape job postings for given keywords
   */
  async scrapeJobs(
    keywords: readonly string[] = DEFAULT_SEARCH_KEYWORDS,
    maxPages: number = SCRAPER_CONFIG.MAX_PAGES_PER_RUN
  ): Promise<ScrapedJobPost[]> {
    const allJobs: ScrapedJobPost[] = [];
    const seenUrls = new Set<string>();

    logScraperActivity('JOBBERMAN', 'Starting scrape', { keywords: keywords.length, maxPages });

    for (const keyword of keywords) {
      try {
        const jobs = await this.scrapeKeyword(keyword, maxPages);

        for (const job of jobs) {
          if (!seenUrls.has(job.sourceUrl)) {
            seenUrls.add(job.sourceUrl);
            allJobs.push(job);
          }
        }

        // Rate limiting between keywords
        await sleep(1000 / SCRAPER_CONFIG.MAX_PAGES_PER_RUN);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        logger.warn({ keyword, error: message }, 'Failed to scrape keyword, continuing');
      }
    }

    logScraperActivity('JOBBERMAN', 'Scrape completed', { totalJobs: allJobs.length });
    return allJobs;
  }

  /**
   * Scrape jobs for a specific keyword
   */
  private async scrapeKeyword(
    keyword: string,
    maxPages: number
  ): Promise<ScrapedJobPost[]> {
    const jobs: ScrapedJobPost[] = [];

    const crawler = new PlaywrightCrawler({
      maxRequestsPerCrawl: maxPages,
      requestHandlerTimeoutSecs: SCRAPER_CONFIG.REQUEST_TIMEOUT_MS / 1000,
      headless: true,
      async requestHandler({ page, request }) {
        await page.waitForLoadState('domcontentloaded');

        // Wait for job listings to load
        await page.waitForSelector('.job-card, .job-listing, [data-job-id]', {
          timeout: 10000,
        }).catch(() => {
          // May not find anything, that's ok
        });

        // Extract job listings
        const listings = await page.evaluate(() => {
          const results: Array<{
            title: string;
            company: string;
            description: string;
            url: string;
            location?: string;
          }> = [];

          // Try different selectors based on site structure
          const jobCards = document.querySelectorAll(
            '.job-card, .job-listing, [data-job-id], article'
          );

          jobCards.forEach((card) => {
            const titleEl = card.querySelector('h2 a, h3 a, .job-title a, .title a');
            const companyEl = card.querySelector('.company-name, .employer, .company');
            const descEl = card.querySelector('.description, .job-description, .summary, p');
            const locationEl = card.querySelector('.location, .job-location, .place');

            if (titleEl && companyEl) {
              results.push({
                title: titleEl.textContent?.trim() || '',
                company: companyEl.textContent?.trim() || '',
                description: descEl?.textContent?.trim() || '',
                url: (titleEl as HTMLAnchorElement).href || '',
                location: locationEl?.textContent?.trim(),
              });
            }
          });

          return results;
        });

        for (const listing of listings) {
          await Dataset.pushData({
            ...listing,
            source: JobBoardSource.JOBBERMAN,
          });
        }
      },
    });

    const searchUrls = this.buildSearchUrls(keyword, maxPages);
    await crawler.run(searchUrls);

    const dataset = await Dataset.open();
    const items = await dataset.getData();
    await dataset.drop();

    for (const item of items.items) {
      jobs.push({
        title: item.title as string,
        company: item.company as string,
        description: item.description as string,
        sourceUrl: item.url as string,
        location: item.location as string | undefined,
        source: JobBoardSource.JOBBERMAN,
      });
    }

    return jobs;
  }

  /**
   * Build search URLs for pagination
   */
  private buildSearchUrls(keyword: string, maxPages: number): string[] {
    const urls: string[] = [];
    const encodedKeyword = encodeURIComponent(keyword);

    for (let page = 1; page <= maxPages; page++) {
      urls.push(`${this.searchUrl}?q=${encodedKeyword}&page=${page}`);
    }

    return urls;
  }

  /**
   * Scrape full job details from a job URL
   */
  async scrapeJobDetails(url: string): Promise<ScrapedJobPost | null> {
    try {
      const crawler = new PlaywrightCrawler({
        maxRequestsPerCrawl: 1,
        requestHandlerTimeoutSecs: SCRAPER_CONFIG.REQUEST_TIMEOUT_MS / 1000,
        headless: true,
        async requestHandler({ page }) {
          await page.waitForLoadState('domcontentloaded');

          const details = await page.evaluate(() => {
            const titleEl = document.querySelector('h1, .job-title');
            const companyEl = document.querySelector('.company-name, .employer');
            const descEl = document.querySelector(
              '.job-description, .description, article, .content'
            );
            const locationEl = document.querySelector('.location, .job-location');

            return {
              title: titleEl?.textContent?.trim() || '',
              company: companyEl?.textContent?.trim() || '',
              description: descEl?.textContent?.trim() || '',
              location: locationEl?.textContent?.trim(),
            };
          });

          await Dataset.pushData({
            ...details,
            url,
            source: JobBoardSource.JOBBERMAN,
          });
        },
      });

      await crawler.run([url]);

      const dataset = await Dataset.open();
      const items = await dataset.getData();
      await dataset.drop();

      if (items.items.length === 0) {
        return null;
      }

      const item = items.items[0];
      return {
        title: item.title as string,
        company: item.company as string,
        description: item.description as string,
        sourceUrl: url,
        location: item.location as string | undefined,
        source: JobBoardSource.JOBBERMAN,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      logger.error({ url, error: message }, 'Failed to scrape job details');
      throw new ExternalServiceError('JobbermanScraper', `Failed to scrape ${url}: ${message}`);
    }
  }
}

export const jobbermanScraper = JobbermanScraper.getInstance();
export default jobbermanScraper;
