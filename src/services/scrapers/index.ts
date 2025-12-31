// Re-export all scrapers
export { WebScraper, webScraper } from './webscraper';
export { JobbermanScraper, jobbermanScraper } from './jobberman';
export { MyJobMagScraper, myjobmagScraper } from './myjobmag';

import { jobbermanScraper } from './jobberman';
import { myjobmagScraper } from './myjobmag';
import { ScrapedJobPost, JobBoardSource } from '@/types/signals';
import { logger } from '@/utils/logger';

/**
 * Scrape all job boards and combine results
 */
export async function scrapeAllJobBoards(
  keywords?: readonly string[],
  maxPagesPerBoard?: number
): Promise<ScrapedJobPost[]> {
  const allJobs: ScrapedJobPost[] = [];

  try {
    logger.info('Starting full job board scrape');

    // Scrape in parallel
    const [jobbermanJobs, myjobmagJobs] = await Promise.all([
      jobbermanScraper.scrapeJobs(keywords, maxPagesPerBoard).catch((err) => {
        logger.error({ error: err.message }, 'Jobberman scrape failed');
        return [] as ScrapedJobPost[];
      }),
      myjobmagScraper.scrapeJobs(keywords, maxPagesPerBoard).catch((err) => {
        logger.error({ error: err.message }, 'MyJobMag scrape failed');
        return [] as ScrapedJobPost[];
      }),
    ]);

    allJobs.push(...jobbermanJobs, ...myjobmagJobs);

    logger.info(
      {
        total: allJobs.length,
        jobberman: jobbermanJobs.length,
        myjobmag: myjobmagJobs.length,
      },
      'Full job board scrape completed'
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    logger.error({ error: message }, 'Full job board scrape failed');
  }

  return allJobs;
}

/**
 * Get scraper for a specific job board
 */
export function getScraperForSource(source: JobBoardSource) {
  switch (source) {
    case JobBoardSource.JOBBERMAN:
      return jobbermanScraper;
    case JobBoardSource.MYJOBMAG:
      return myjobmagScraper;
    default:
      throw new Error(`No scraper available for source: ${source}`);
  }
}
