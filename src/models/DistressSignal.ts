import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { SignalSourceType, SignalCategory } from '@/types/signals';

@Entity('company_distress_signals')
export class DistressSignal {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'twenty_company_id', type: 'uuid', nullable: true })
  @Index('idx_signals_company')
  twentyCompanyId?: string;

  @Column({ name: 'signal_type', type: 'varchar', length: 50 })
  @Index('idx_signals_type')
  signalType!: SignalSourceType;

  @Column({ name: 'signal_category', type: 'varchar', length: 50, nullable: true })
  signalCategory?: SignalCategory;

  @Column({ name: 'source_url', type: 'text', nullable: true })
  sourceUrl?: string;

  @Column({ name: 'raw_content', type: 'text', nullable: true })
  rawContent?: string;

  @Column({ name: 'extracted_evidence', type: 'jsonb', nullable: true })
  extractedEvidence?: string[];

  @Column({ name: 'signal_score', type: 'integer', nullable: true })
  signalScore?: number;

  @Column({ name: 'detected_at', type: 'timestamp', default: () => 'NOW()' })
  detectedAt!: Date;

  @Column({ name: 'processed', type: 'boolean', default: false })
  @Index('idx_signals_processed')
  processed!: boolean;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
