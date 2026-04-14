import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RankGroup } from '../../entity/rank-group.entity';
import { RankGroupsService } from './rank-groups.service';
import { RankGroupsController } from './rank-groups.controller';

@Module({
  imports: [TypeOrmModule.forFeature([RankGroup])],
  controllers: [RankGroupsController],
  providers: [RankGroupsService],
  exports: [RankGroupsService],
})
export class RankGroupsModule {}
