import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';
import { LeaveType } from './leave-type.entity';
import { Soldier } from './soldier.entity';

export enum LeaveRequestStatus {
  DRAFT = 'DRAFT', // Nháp
  UNIT_PENDING = 'UNIT_PENDING', // Chờ duyệt cấp đơn vị (cấp trên trực tiếp)
  UNIT_APPROVED = 'UNIT_APPROVED', // Đã duyệt tại 1 cấp đơn vị, đang chuyển lên cấp trên kế tiếp
  PENDING_ADMIN_APPROVAL = 'PENDING_ADMIN_APPROVAL', // Đã duyệt hết các cấp đơn vị, chờ ADMIN phê duyệt
  APPROVED = 'APPROVED', // ADMIN đã phê duyệt - đủ điều kiện in để thủ trưởng ký
  SIGNED = 'SIGNED', // Đã in và được thủ trưởng ký (hoàn tất)
  REJECTED = 'REJECTED', // Từ chối
  CANCELLED = 'CANCELLED', // Hủy
}

@Entity('leave_requests')
export class LeaveRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  userId?: string;

  @ManyToOne(() => User, {
    onDelete: 'CASCADE',
    nullable: true,
  })
  @JoinColumn({ name: 'userId' })
  user?: User;

  @Column({ nullable: true })
  soldierId?: string;

  @ManyToOne(() => Soldier, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'soldierId' })
  soldier?: Soldier;

  @Column({ nullable: true })
  leaveTypeId?: string;

  @ManyToOne(() => LeaveType, {
    onDelete: 'SET NULL',
    nullable: true,
  })
  @JoinColumn({ name: 'leaveTypeId' })
  leaveType?: LeaveType;

  @Column({ type: 'datetime' })
  startDate: Date; // Ngày bắt đầu

  @Column({ type: 'datetime' })
  endDate: Date; // Ngày kết thúc

  @Column({ type: 'decimal', precision: 6, scale: 1, default: 1 })
  leaveDays: number; // Số ngày nghỉ (có thể là số thập phân nếu nửa ngày)

  @Column({ type: 'enum', enum: LeaveRequestStatus, default: LeaveRequestStatus.UNIT_PENDING })
  status: LeaveRequestStatus;

  @Column({ nullable: true })
  submittedUnitId?: string;

  @Column({ type: 'int', nullable: true })
  submittedUnitLevel?: number;

  @Column({ type: 'text', nullable: true })
  reason?: string; // Lý do

  @Column({ type: 'text', nullable: true })
  notes?: string; // Ghi chú

  @Column({ nullable: true })
  unitApprovedBy?: string;

  @Column({ type: 'datetime', nullable: true })
  unitApprovedDate?: Date;

  @Column({ type: 'text', nullable: true })
  unitApprovalNotes?: string;

  @Column({ nullable: true })
  approvedBy?: string; // Người duyệt

  @Column({ type: 'datetime', nullable: true })
  approvedDate?: Date;

  @Column({ type: 'text', nullable: true })
  approvalNotes?: string; // Ghi chú khi duyệt

  // Các trường cho phê duyệt đa cấp
  @Column({ type: 'varchar', nullable: true })
  currentApprovingUnitId?: string | null;

  @Column({ type: 'json', nullable: true })
  approvalHistory?: any;

  // Xác nhận thủ trưởng đã ký sau khi in (chỉ thực hiện được sau khi ADMIN phê duyệt)
  @Column({ nullable: true })
  signedBy?: string;

  @Column({ type: 'datetime', nullable: true })
  signedDate?: Date;

  // Các trường cho tranh thủ theo tuần (Utilizer Leave)
  @Column({ type: 'int', nullable: true })
  weekNumber?: number; // Tuần thứ mấy

  @Column({ type: 'decimal', precision: 5, scale: 2, nullable: true })
  utilizationPercentage?: number; // % tranh thủ (dùng cho tranh thủ theo tuần)

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
