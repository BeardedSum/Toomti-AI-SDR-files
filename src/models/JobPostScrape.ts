import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { JobBoardSource } from '@/types/signals';

@Entity('job_post_scrapes')
export class JobPostScrape {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'source', type: 'varchar', length: 50 })
  source!: JobBoardSource;

  @Column({ name: 'source_url', type: 'text', unique: true })
  sourceUrl!: string;

  @Column({ name: 'job_title', type: 'text', nullable: true })
  jobTitle?: string;

  @Column({ name: 'company_name', type: 'text', nullable: true })
  @Index('idx_jobs_company')
  companyName?: string;

  @Column({ name: 'company_matched_id', type: 'uuid', nullable: true })
  companyMatchedId?: string;

  @Column({ name: 'raw_description', type: 'text', nullable: true })
  rawDescription?: string;

  @Column({ name: 'keywords_detected', type: 'jsonb', nullable: true })
  keywordsDetected?: string[];

  @Column({ name: 'is_fleet_related', type: 'boolean', default: false })
  @Index('idx_jobs_fleet')
  isFleetRelated!: boolean;

  @Column({ name: 'relevance_score', type: 'integer', nullable: true })
  relevanceScore?: number;

  @Column({ name: 'scraped_at', type: 'timestamp', default: () => 'NOW()' })
  scrapedAt!: Date;

  @Column({ name: 'processed', type: 'boolean', default: false })
  @Index('idx_jobs_processed')
  processed!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
