import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LeaveType } from '../../entity/leave-type.entity';
import { CreateLeaveTypeDto, UpdateLeaveTypeDto } from './dto/leave-type.dto';

@Injectable()
export class LeaveTypesService {
  constructor(
    @InjectRepository(LeaveType)
    private readonly leaveTypeRepository: Repository<LeaveType>,
  ) {}

  async create(createLeaveTypeDto: CreateLeaveTypeDto) {
    const leaveType = this.leaveTypeRepository.create(createLeaveTypeDto);
    return await this.leaveTypeRepository.save(leaveType);
  }

  async findAll() {
    return await this.leaveTypeRepository.find({
      order: { orderIndex: 'ASC' },
    });
  }

  async findOne(id: string) {
    return await this.leaveTypeRepository.findOneBy({ id });
  }

  async findByCode(code: string) {
    return await this.leaveTypeRepository.findOneBy({ code: code as any });
  }

  async update(id: string, updateLeaveTypeDto: UpdateLeaveTypeDto) {
    await this.leaveTypeRepository.update(id, updateLeaveTypeDto);
    return await this.findOne(id);
  }

  async remove(id: string) {
    return await this.leaveTypeRepository.delete(id);
  }
}
