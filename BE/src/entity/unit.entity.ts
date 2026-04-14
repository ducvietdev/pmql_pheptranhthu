import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  OneToMany,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UnitType } from './unit-type.entity';

@Entity('units')
export class Unit {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  code: string; // VD: "001", "001.001", "001.001.001"

  @Column()
  name: string;

  @Column({ nullable: true })
  parentId: string | null;

  @Column({ nullable: true })
  unitTypeId?: string; // Loại đơn vị

  @ManyToOne(() => UnitType, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'unitTypeId' })
  unitType?: UnitType | null;

  @Column({ default: 0 })
  level: number; // 0 = gốc, 1 = cấp 1, v.v.

  @Column({ nullable: true })
  commander: string; // Chỉ huy đơn vị

  @Column({ type: 'text', nullable: true })
  notes: string;

  @ManyToOne(() => Unit, (unit) => unit.children, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'parentId' })
  parent: Unit;

  @OneToMany(() => Unit, (unit) => unit.parent)
  children: Unit[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
