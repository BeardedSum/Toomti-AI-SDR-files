import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { DecisionMaker } from '@/types/leads';

@Entity('company_research')
export class CompanyResearch {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'twenty_company_id', type: 'uuid' })
  @Index('idx_research_company')
  twentyCompanyId!: string;

  @Column({ name: 'research_brief', type: 'text', nullable: true })
  researchBrief?: string;

  @Column({ name: 'decision_makers', type: 'jsonb', nullable: true })
  decisionMakers?: DecisionMaker[];

  @Column({ name: 'tech_stack_detected', type: 'varchar', length: 100, nullable: true })
  techStackDetected?: string;

  @Column({ name: 'pitch_angle', type: 'text', nullable: true })
  pitchAngle?: string;

  @Column({ name: 'conversation_starters', type: 'jsonb', nullable: true })
  conversationStarters?: string[];

  @Column({ name: 'sources', type: 'jsonb', nullable: true })
  sources?: string[];

  @Column({ name: 'generated_at', type: 'timestamp', default: () => 'NOW()' })
  generatedAt!: Date;

  @Column({ name: 'model_used', type: 'varchar', length: 50, nullable: true })
  modelUsed?: string;

  @Column({ name: 'tokens_used', type: 'integer', nullable: true })
  tokensUsed?: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
