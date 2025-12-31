import 'dotenv/config';
import { jobbermanScraper } from '../src/services/scrapers/jobberman';
import { myjobmagScraper } from '../src/services/scrapers/myjobmag';
import { scrapeAllJobBoards } from '../src/services/scrapers';
import { signalProcessorQueue } from '../src/services/queue/signalProcessor';
import { initializeDatabase, closeDatabase } from '../src/config/database';
import { initializeRedis, closeRedis } from '../src/config/redis';
import { logger } from '../src/utils/logger';
import { DEFAULT_SEARCH_KEYWORDS } from '../src/utils/constants';

/**
 * Parse command line arguments
 */
function parseArgs(): { source: string; keywords?: string[]; maxPages?: number; processQueue: boolean } {
  const args = process.argv.slice(2);
  const source = args[0] || 'all';

  const options = {
    source,
    keywords: undefined as string[] | undefined,
    maxPages: undefined as number | undefined,
    processQueue: false,
  };

  for (let i = 1; i < args.length; i++) {
    if (args[i] === '--keywords' && args[i + 1]) {
      options.keywords = args[i + 1].split(',').map((k) => k.trim());
      i++;
    } else if (args[i] === '--pages' && args[i + 1]) {
      options.maxPages = parseInt(args[i + 1], 10);
      i++;
    } else if (args[i] === '--process') {
      options.processQueue = true;
    }
  }

  return options;
}

/**
 * Run scraper based on source
 */
async function runScraper(): Promise<void> {
  const { source, keywords, maxPages, processQueue } = parseArgs();

  logger.info(
    { source, keywords: keywords?.length, maxPages, processQueue },
    'Starting scraper'
  );

  // Initialize database and Redis if processing
  if (processQueue) {
    await initializeDatabase();
    await initializeRedis();
    signalProcessorQueue.startWorker();
  }

  try {
    const searchKeywords = keywords || (DEFAULT_SEARCH_KEYWORDS as unknown as string[]);
    const pages = maxPages || 5;

    let jobs;

    switch (source.toLowerCase()) {
      case 'jobberman':
        logger.info('Running Jobberman scraper');
        jobs = await jobbermanScraper.scrapeJobs(searchKeywords, pages);
        break;

      case 'myjobmag':
        logger.info('Running MyJobMag scraper');
        jobs = await myjobmagScraper.scrapeJobs(searchKeywords, pages);
        break;

      case 'all':
        logger.info('Running all scrapers');
        jobs = await scrapeAllJobBoards(searchKeywords, pages);
        break;

      default:
        logger.error({ source }, 'Unknown scraper source');
        console.log(`
Usage: npm run scraper:<source> [options]

Sources:
  jobberman   - Scrape Jobberman job board
  myjobmag    - Scrape MyJobMag job board
  all         - Scrape all job boards

Options:
  --keywords "keyword1,keyword2"  - Custom search keywords
  --pages 5                       - Max pages to scrape per keyword
  --process                       - Queue results for AI processing

Examples:
  npm run scraper:jobberman
  npm run scraper:all -- --keywords "fleet manager,logistics" --pages 3
  npm run scraper:all -- --process
        `);
        process.exit(1);
    }

    logger.info({ totalJobs: jobs.length }, 'Scraping completed');

    // Output results
    console.log('\n=== Scraping Results ===\n');
    console.log(`Total jobs found: ${jobs.length}`);

    if (jobs.length > 0) {
      console.log('\nSample results:');
      jobs.slice(0, 5).forEach((job, i) => {
        console.log(`\n${i + 1}. ${job.title}`);
        console.log(`   Company: ${job.company}`);
        console.log(`   Source: ${job.source}`);
        console.log(`   URL: ${job.sourceUrl}`);
      });

      if (jobs.length > 5) {
        console.log(`\n... and ${jobs.length - 5} more`);
      }
    }

    // Queue for processing if requested
    if (processQueue && jobs.length > 0) {
      logger.info('Queuing jobs for processing');
      await signalProcessorQueue.addBatch(jobs);
      console.log(`\nQueued ${jobs.length} jobs for AI processing`);

      // Wait a bit for processing to start
      await new Promise((resolve) => setTimeout(resolve, 5000));

      const stats = await signalProcessorQueue.getStats();
      console.log('\nQueue status:', stats);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    logger.error({ error: message }, 'Scraper failed');
    throw error;
  } finally {
    if (processQueue) {
      await signalProcessorQueue.stopWorker();
      await closeDatabase();
      await closeRedis();
    }
  }
}

// Run scraper
runScraper().catch((error) => {
  console.error('Scraper failed:', error);
  process.exit(1);
});
