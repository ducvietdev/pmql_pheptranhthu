import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UnitType } from '../../entity/unit-type.entity';
import { CreateUnitTypeDto, UpdateUnitTypeDto } from './dto/unit-type.dto';

@Injectable()
export class UnitTypesService {
  constructor(
    @InjectRepository(UnitType)
    private readonly unitTypeRepository: Repository<UnitType>,
  ) {}

  async create(createUnitTypeDto: CreateUnitTypeDto) {
    const unitType = this.unitTypeRepository.create(createUnitTypeDto);
    return await this.unitTypeRepository.save(unitType);
  }

  async findAll() {
    return await this.unitTypeRepository.find({
      order: { orderIndex: 'ASC' },
    });
  }

  async findOne(id: string) {
    return await this.unitTypeRepository.findOneBy({ id });
  }

  async update(id: string, updateUnitTypeDto: UpdateUnitTypeDto) {
    await this.unitTypeRepository.update(id, updateUnitTypeDto);
    return await this.findOne(id);
  }

  async remove(id: string) {
    return await this.unitTypeRepository.delete(id);
  }
}
