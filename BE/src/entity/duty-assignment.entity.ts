import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Unique,
} from 'typeorm';
import { DutyPeriod } from './duty-period.entity';
import { Unit } from './unit.entity';
import { Soldier } from './soldier.entity';

@Entity('duty_assignments')
@Unique(['dutyPeriodId', 'soldierId', 'date'])
export class DutyAssignment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  dutyPeriodId: string;

  @ManyToOne(() => DutyPeriod, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'dutyPeriodId' })
  dutyPeriod: DutyPeriod;

  @Column()
  unitId: string;

  @ManyToOne(() => Unit, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'unitId' })
  unit: Unit;

  @Column()
  soldierId: string;

  @ManyToOne(() => Soldier, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'soldierId' })
  soldier: Soldier;

  /** Ngày trực cụ thể (YYYY-MM-DD) */
  @Column({ type: 'date' })
  date: Date;

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
