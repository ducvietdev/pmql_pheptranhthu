import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Soldier } from 'src/entity/soldier.entity';
import { Unit } from 'src/entity/unit.entity';
import { Rank } from 'src/entity/rank.entity';
import { SoldiersController } from './soldiers.controller';
import { SoldiersService } from './soldiers.service';

@Module({
  imports: [TypeOrmModule.forFeature([Soldier, Unit, Rank])],
  controllers: [SoldiersController],
  providers: [SoldiersService],
})
export class SoldiersModule {}
