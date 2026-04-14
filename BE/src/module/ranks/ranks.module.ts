import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Rank } from '../../entity/rank.entity';
import { RankGroup } from '../../entity/rank-group.entity';
import { RanksService } from './ranks.service';
import { RanksController } from './ranks.controller';

@Module({
  imports: [TypeOrmModule.forFeature([Rank, RankGroup])],
  controllers: [RanksController],
  providers: [RanksService],
  exports: [RanksService],
})
export class RanksModule {}
