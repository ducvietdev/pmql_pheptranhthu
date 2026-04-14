// src/auth/cron-clean-blacklist.service.ts
import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Blacklist } from 'src/entity/blacklist.entity';
import { Repository, LessThan } from 'typeorm';

@Injectable()
export class CronCleanBlacklistService {
  constructor(
    @InjectRepository(Blacklist)
    private blacklistRepository: Repository<Blacklist>,
  ) {}

  @Cron(CronExpression.EVERY_2_HOURS)
  async handleCron() {
    const now = new Date();
    const result = await this.blacklistRepository.delete({
      expiredAt: LessThan(now),
    });

    console.log(`🗑️ Cleaned ${result.affected} expired blacklisted tokens`);
  }
}
