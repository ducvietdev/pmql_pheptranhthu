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

@Entity('leave_balances')
export class LeaveBalance {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  userId: string;

  @ManyToOne(() => User, (user) => user.leaveBalances, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  leaveTypeId: string;

  @ManyToOne(() => LeaveType, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'leaveTypeId' })
  leaveType: LeaveType;

  @Column({ type: 'int', default: 0 })
  totalDays: number; // Tổng số ngày phép

  @Column({ type: 'decimal', precision: 6, scale: 1, default: 0 })
  usedDays: number; // Ngày phép đã sử dụng

  @Column({ type: 'int' })
  year: number; // Năm tính phép

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  // Computed property: ngày phép còn lại
  getRemainingDays(): number {
    return this.totalDays - this.usedDays;
  }
}
