import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { RankGroup } from './rank-group.entity';

@Entity('ranks')
export class Rank {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true })
  code: string; // VD: "01", "02", "03"

  @Column()
  name: string; // VD: "Hạ sĩ", "Trung sĩ", "Thượng sĩ"

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ default: 0 })
  orderIndex: number; // Để sắp xếp

  @Column({ nullable: true })
  rankGroupId?: string;

  @ManyToOne(() => RankGroup, (rankGroup) => rankGroup.ranks, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'rankGroupId' })
  rankGroup?: RankGroup;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
