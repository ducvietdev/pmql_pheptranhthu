import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum LeaveTypeEnum {
  TRANH_THU = 'TRANH_THU', // Tranh thủ (theo tuần)
  PHEP_THUONG = 'PHEP_THUONG', // Phép thường
  PHEP_DAC_BIET = 'PHEP_DAC_BIET', // Phép đặc biệt (10 ngày/năm)
}

export enum LeaveRequestMode {
  WEEKLY_PERCENTAGE = 'WEEKLY_PERCENTAGE',
  DATE_RANGE = 'DATE_RANGE',
}

@Entity('leave_types')
export class LeaveType {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: LeaveTypeEnum, unique: true })
  code: LeaveTypeEnum;

  @Column()
  name: string; // VD: "Tranh thủ", "Phép thường", "Phép đặc biệt"

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({
    type: 'enum',
    enum: LeaveRequestMode,
    default: LeaveRequestMode.DATE_RANGE,
  })
  requestMode: LeaveRequestMode;

  @Column({ default: 0 })
  defaultDays?: number; // Số ngày mặc định (ví dụ: 10 ngày cho phép đặc biệt)

  @Column({ default: false })
  fixedAnnualQuota?: boolean;

  @Column({ default: false })
  requiresWeekNumber?: boolean;

  @Column({ type: 'text', nullable: true })
  scheduleDescription?: string;

  @Column({ type: 'json', nullable: true })
  unitTypeQuotaConfig?: Array<{ unitTypeCode: string; percentage: number }>;

  @Column({ default: 0 })
  orderIndex: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
