import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Unit } from './unit.entity';
import { Rank } from './rank.entity';

@Entity('soldiers')
export class Soldier {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  fullName: string;

  @Column()
  unitId: string;

  @ManyToOne(() => Unit, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'unitId' })
  unit: Unit;

  @Column({ nullable: true })
  rankId?: string;

  @ManyToOne(() => Rank, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'rankId' })
  rank?: Rank | null;

  @Column({ nullable: true })
  militaryIdNumber?: string;

  @Column({ nullable: true })
  residentialAddress?: string;

  @Column({ type: 'decimal', precision: 6, scale: 2, nullable: true })
  distanceToUnit?: number;

  @Column({ type: 'date', nullable: true })
  enlistmentDate?: Date;

  @Column({ type: 'int', default: 0 })
  yearsOfService: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, default: 0 })
  totalLeaveDays: number;

  @Column({ type: 'decimal', precision: 6, scale: 2, default: 0 })
  usedLeaveDays: number;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
