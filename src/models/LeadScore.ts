import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { ScoreComponents } from '@/types/leads';

@Entity('lead_scores')
export class LeadScore {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'twenty_company_id', type: 'uuid' })
  @Index('idx_scores_company')
  twentyCompanyId!: string;

  @Column({ name: 'total_score', type: 'integer' })
  @Index('idx_scores_total')
  totalScore!: number;

  @Column({ name: 'score_components', type: 'jsonb' })
  scoreComponents!: ScoreComponents;

  @Column({ name: 'sector_multiplier', type: 'decimal', precision: 3, scale: 2, default: 1.0 })
  sectorMultiplier!: number;

  @Column({ name: 'size_multiplier', type: 'decimal', precision: 3, scale: 2, default: 1.0 })
  sizeMultiplier!: number;

  @Column({ name: 'recommendation', type: 'varchar', length: 20 })
  recommendation!: string;

  @Column({ name: 'calculated_at', type: 'timestamp', default: () => 'NOW()' })
  calculatedAt!: Date;

  @Column({ name: 'valid_until', type: 'timestamp', nullable: true })
  validUntil?: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
