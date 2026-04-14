// src/auth/blacklist.service.ts
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Blacklist } from 'src/entity/blacklist.entity';
import { Repository } from 'typeorm';

@Injectable()
export class BlacklistService {
  constructor(
    @InjectRepository(Blacklist)
    private blacklistRepository: Repository<Blacklist>,
  ) {}

  async isBlacklisted(token: string) {
    return await this.blacklistRepository.findOne({ where: { token } });
  }

  async add(token: string, expiredAt: Date) {
    const newBlacklist = this.blacklistRepository.create({ token, expiredAt });
    return await this.blacklistRepository.save(newBlacklist);
  }
}
