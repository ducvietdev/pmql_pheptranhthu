import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BlacklistService } from './blacklist.service';
import { Blacklist } from 'src/entity/blacklist.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Blacklist])],
  providers: [BlacklistService],
  exports: [BlacklistService, TypeOrmModule],
})
export class BlacklistModule {}
