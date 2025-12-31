import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity('pipeline_metrics')
@Index('idx_metrics_date', ['metricDate'], { unique: true })
export class PipelineMetrics {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'metric_date', type: 'date' })
  metricDate!: Date;

  @Column({ name: 'signals_detected', type: 'integer', default: 0 })
  signalsDetected!: number;

  @Column({ name: 'leads_scored', type: 'integer', default: 0 })
  leadsScored!: number;

  @Column({ name: 'research_generated', type: 'integer', default: 0 })
  researchGenerated!: number;

  @Column({ name: 'outreach_sent', type: 'integer', default: 0 })
  outreachSent!: number;

  @Column({ name: 'responses_received', type: 'integer', default: 0 })
  responsesReceived!: number;

  @Column({ name: 'demos_booked', type: 'integer', default: 0 })
  demosBooked!: number;

  @Column({ name: 'total_ai_tokens', type: 'integer', default: 0 })
  totalAiTokens!: number;

  @Column({ name: 'total_ai_cost_usd', type: 'decimal', precision: 10, scale: 4, default: 0 })
  totalAiCostUsd!: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
