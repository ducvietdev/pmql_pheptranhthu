import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('unit_types')
export class UnitType {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  code: string; // VD: "TIEU_DOAN", "DAI_DOI"

  @Column()
  name: string; // VD: "Tiểu đoàn", "Đại đội"

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ default: 0 })
  orderIndex: number;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
