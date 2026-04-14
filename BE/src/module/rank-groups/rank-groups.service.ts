import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RankGroup } from '../../entity/rank-group.entity';
import { CreateRankGroupDto, UpdateRankGroupDto } from './dto/rank-group.dto';

@Injectable()
export class RankGroupsService {
  constructor(
    @InjectRepository(RankGroup)
    private readonly rankGroupRepository: Repository<RankGroup>,
  ) {}

  async create(createRankGroupDto: CreateRankGroupDto) {
    const rankGroup = this.rankGroupRepository.create(createRankGroupDto);
    return await this.rankGroupRepository.save(rankGroup);
  }

  async findAll() {
    return await this.rankGroupRepository.find({
      order: { orderIndex: 'ASC', createdAt: 'ASC' },
    });
  }

  async findOne(id: string) {
    return await this.rankGroupRepository.findOneBy({ id });
  }

  async update(id: string, updateRankGroupDto: UpdateRankGroupDto) {
    await this.rankGroupRepository.update(id, updateRankGroupDto);
    return await this.findOne(id);
  }

  async remove(id: string) {
    return await this.rankGroupRepository.delete(id);
  }
}
