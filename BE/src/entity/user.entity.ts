import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  Unique,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { UserRole } from './user-role.entity';
import { Unit } from './unit.entity';
import { Rank } from './rank.entity';
import { LeaveBalance } from './leave-balance.entity';

@Entity()
@Unique(['email'])
@Unique(['phoneNumber'])
@Unique(['refreshToken'])
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  firstName?: string;

  @Column({ nullable: true })
  lastName?: string;

  @Column()
  email: string;

  @Column()
  password: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ nullable: true })
  lastLogin?: Date;

  @Column({ nullable: true })
  phoneNumber?: string;

  @Column({ type: 'varchar', nullable: true })
  refreshToken?: string | null;

  @Column({ nullable: true })
  avatarUrl?: string;

  @Column({ default: false })
  blocked: boolean;

  @Column({ nullable: true })
  unitId?: string | null;

  @ManyToOne(() => Unit, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'unitId' })
  unit?: Unit | null;

  // ─────── Thông tin quân nhân ────────
  @Column({ nullable: true })
  militaryIdNumber?: string; // Số hiệu quân

  @Column({ nullable: true })
  rankId?: string;

  @ManyToOne(() => Rank, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'rankId' })
  rank?: Rank | null;

  @Column({ nullable: true })
  residentialAddress?: string; // Nơi thường trú

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  distanceToUnit?: number; // Khoảng cách đến đơn vị (km)

  @OneToMany(() => UserRole, (userRole) => userRole.user)
  userRoles: UserRole[];

  @OneToMany(() => LeaveBalance, (leaveBalance) => leaveBalance.user)
  leaveBalances: LeaveBalance[];
}
