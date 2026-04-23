import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { DutyPeriod } from './duty-period.entity';
import { Unit } from './unit.entity';

export enum DutyReportStatus {
  PENDING = 'PENDING',       // Chưa nộp
  SUBMITTED = 'SUBMITTED',   // Đã nộp
  APPROVED = 'APPROVED',     // Đã phê duyệt
}

@Entity('duty_reports')
export class DutyReport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  dutyPeriodId: string;

  @ManyToOne(() => DutyPeriod, (period) => period.reports, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'dutyPeriodId' })
  dutyPeriod: DutyPeriod;

  @Column()
  unitId: string;

  @ManyToOne(() => Unit, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'unitId' })
  unit: Unit;

  /** Quân số trực thực tế */
  @Column({ type: 'int', default: 0 })
  reportedStrength: number;

  /** Tổng quân số đơn vị */
  @Column({ type: 'int', default: 0 })
  totalStrength: number;

  /** Phần trăm quân số trực (%) */
  @Column({ type: 'decimal', precision: 5, scale: 2, default: 0 })
  dutyPercentage: number;

  @Column({ type: 'enum', enum: DutyReportStatus, default: DutyReportStatus.PENDING })
  status: DutyReportStatus;

  @Column({ type: 'datetime', nullable: true })
  submittedAt?: Date;

  @Column({ type: 'datetime', nullable: true })
  approvedAt?: Date;

  @Column({ nullable: true })
  approvedBy?: string; // userId of approver

  @Column({ type: 'text', nullable: true })
  notes?: string;

  // Các trường cho phê duyệt đa cấp
  @Column({ type: 'varchar', nullable: true })
  currentApprovingUnitId?: string | null;

  @Column({ type: 'json', nullable: true })
  approvalHistory?: any;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
