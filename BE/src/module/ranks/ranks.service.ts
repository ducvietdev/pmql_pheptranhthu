import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Rank } from '../../entity/rank.entity';
import { CreateRankDto, UpdateRankDto } from './dto/rank.dto';

@Injectable()
export class RanksService {
  constructor(
    @InjectRepository(Rank)
    private readonly rankRepository: Repository<Rank>,
  ) {}

  async create(createRankDto: CreateRankDto) {
    const rank = this.rankRepository.create(createRankDto);
    return await this.rankRepository.save(rank);
  }

  async findAll() {
    return await this.rankRepository.find({
      relations: ['rankGroup'],
      order: { orderIndex: 'ASC' },
    });
  }

  async findOne(id: string) {
    return await this.rankRepository.findOne({
      where: { id },
      relations: ['rankGroup'],
    });
  }

  async update(id: string, updateRankDto: UpdateRankDto) {
    await this.rankRepository.update(id, updateRankDto);
    return await this.findOne(id);
  }

  async remove(id: string) {
    return await this.rankRepository.delete(id);
  }
}
