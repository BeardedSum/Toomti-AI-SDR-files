import 'dotenv/config';
import { DataSource, DataSourceOptions } from 'typeorm';
import { DistressSignal } from '@/models/DistressSignal';
import { LeadScore } from '@/models/LeadScore';
import { CompanyResearch } from '@/models/CompanyResearch';
import { OutreachSequence } from '@/models/OutreachSequence';
import { JobPostScrape } from '@/models/JobPostScrape';
import { PipelineMetrics } from '@/models/PipelineMetrics';

const isProduction = process.env.NODE_ENV === 'production';

const baseConfig: DataSourceOptions = {
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [
    DistressSignal,
    LeadScore,
    CompanyResearch,
    OutreachSequence,
    JobPostScrape,
    PipelineMetrics,
  ],
  migrations: ['migrations/*.ts'],
  synchronize: false, // Never true in production
  logging: isProduction ? ['error'] : ['query', 'error'],
  ssl: isProduction ? { rejectUnauthorized: false } : false,
};

export const AppDataSource = new DataSource(baseConfig);

/**
 * Initialize database connection
 */
export async function initializeDatabase(): Promise<DataSource> {
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
  }
  return AppDataSource;
}

/**
 * Close database connection
 */
export async function closeDatabase(): Promise<void> {
  if (AppDataSource.isInitialized) {
    await AppDataSource.destroy();
  }
}

/**
 * Get repository for an entity
 */
export function getRepository<T>(entity: new () => T) {
  return AppDataSource.getRepository(entity);
}

export default AppDataSource;
