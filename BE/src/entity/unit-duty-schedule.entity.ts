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
import { Soldier } from './soldier.entity';

/**
 * Lịch phân công đơn vị trực theo ngày do ADMIN/SUPER_ADMIN tạo.
 * ADMIN chỉ định đơn vị nào phải trực vào ngày nào, và đặt % quân số yêu cầu.
 * Cấp USER (trong đơn vị) tự phân công quân nhân cụ thể dựa trên lịch này.
 */
@Entity('unit_duty_schedules')
export class UnitDutySchedule {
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

  /** Ngày đơn vị phải trực (YYYY-MM-DD). Nếu null -> áp dụng cho cả đợt trực. */
  @Column({ type: 'date', nullable: true })
  date?: Date | null;

  /**
   * % quân số ADMIN yêu cầu đơn vị trực trong ngày này.
   * Nếu null → áp dụng % chung của đợt trực.
   */
  @Column({ type: 'float', nullable: true })
  dutyPercentage?: number | null;

  /** Chỉ huy/người phụ trách của đơn vị trong ngày trực (text hoặc link tới quân nhân) */
  @Column({ type: 'varchar', length: 255, nullable: true })
  commanderName?: string | null;

  @Column({ nullable: true })
  commanderId?: string | null;

  @ManyToOne(() => Soldier, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'commanderId' })
  commander?: Soldier | null;

  @Column({ type: 'text', nullable: true })
  notes?: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
