import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { DutyReport } from './duty-report.entity';

export enum DutyPeriodStatus {
  UPCOMING = 'UPCOMING',   // Sắp diễn ra
  ACTIVE = 'ACTIVE',       // Đang diễn ra
  COMPLETED = 'COMPLETED', // Đã kết thúc
  CANCELLED = 'CANCELLED', // Đã hủy
}

@Entity('duty_periods')
export class DutyPeriod {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string; // Tên đợt trực, VD: "Trực lễ 30/4–1/5 năm 2026"

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'date' })
  startDate: Date;

  @Column({ type: 'date' })
  endDate: Date;

  @Column({
    type: 'enum',
    enum: DutyPeriodStatus,
    default: DutyPeriodStatus.UPCOMING,
  })
  status: DutyPeriodStatus;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @OneToMany(() => DutyReport, (report) => report.dutyPeriod)
  reports: DutyReport[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
