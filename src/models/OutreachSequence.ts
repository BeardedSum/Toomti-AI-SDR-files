import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { OutreachChannel, OutreachStatus } from '@/types/ai';

@Entity('outreach_sequences')
export class OutreachSequence {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'twenty_company_id', type: 'uuid' })
  @Index('idx_outreach_company')
  twentyCompanyId!: string;

  @Column({ name: 'twenty_person_id', type: 'uuid', nullable: true })
  twentyPersonId?: string;

  @Column({ name: 'channel', type: 'varchar', length: 20 })
  channel!: OutreachChannel;

  @Column({ name: 'sequence_step', type: 'integer', default: 1 })
  sequenceStep!: number;

  @Column({ name: 'message_content', type: 'text' })
  messageContent!: string;

  @Column({ name: 'personalization_data', type: 'jsonb', nullable: true })
  personalizationData?: Record<string, string>;

  @Column({ name: 'scheduled_at', type: 'timestamp', nullable: true })
  @Index('idx_outreach_scheduled')
  scheduledAt?: Date;

  @Column({ name: 'sent_at', type: 'timestamp', nullable: true })
  sentAt?: Date;

  @Column({ name: 'status', type: 'varchar', length: 20, default: OutreachStatus.DRAFT })
  @Index('idx_outreach_status')
  status!: OutreachStatus;

  @Column({ name: 'response_received_at', type: 'timestamp', nullable: true })
  responseReceivedAt?: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
