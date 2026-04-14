import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { LeaveRequest, LeaveRequestStatus } from '../../entity/leave-request.entity';
import { LeaveBalance } from '../../entity/leave-balance.entity';
import { User } from '../../entity/user.entity';
import { Unit } from '../../entity/unit.entity';
import { LeaveRequestMode, LeaveType, LeaveTypeEnum } from '../../entity/leave-type.entity';
import { Soldier } from '../../entity/soldier.entity';
import {
  CreateLeaveRequestDto,
  UpdateLeaveRequestDto,
  ApproveLeaveRequestDto,
  RejectLeaveRequestDto,
  UnitApproveLeaveRequestDto,
  BatchCreateSoldierLeaveRequestDto,
} from './dto/leave-request.dto';
import {
  CreateLeaveBalanceDto,
  UpdateLeaveBalanceDto,
} from './dto/leave-balance.dto';

@Injectable()
export class LeavesService {
  constructor(
    @InjectRepository(LeaveRequest)
    private readonly leaveRequestRepository: Repository<LeaveRequest>,
    @InjectRepository(LeaveBalance)
    private readonly leaveBalanceRepository: Repository<LeaveBalance>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Unit)
    private readonly unitRepository: Repository<Unit>,
    @InjectRepository(LeaveType)
    private readonly leaveTypeRepository: Repository<LeaveType>,
    @InjectRepository(Soldier)
    private readonly soldierRepository: Repository<Soldier>,
  ) {}

  private async getAccessibleUnitIds(unitId: string): Promise<string[]> {
    const units = await this.unitRepository.find({
      select: ['id', 'parentId'],
    });

    const allowed = new Set<string>([unitId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const unit of units) {
        if (unit.parentId && allowed.has(unit.parentId) && !allowed.has(unit.id)) {
          allowed.add(unit.id);
          changed = true;
        }
      }
    }

    return [...allowed];
  }

  private async findLeaveRequestInScope(id: string, requester: any) {
    const query = this.leaveRequestRepository
      .createQueryBuilder('lr')
      .leftJoinAndSelect('lr.user', 'user')
      .leftJoinAndSelect('user.unit', 'userUnit')
      .leftJoinAndSelect('user.rank', 'userRank')
      .leftJoinAndSelect('lr.soldier', 'soldier')
      .leftJoinAndSelect('soldier.unit', 'soldierUnit')
      .leftJoinAndSelect('soldier.rank', 'soldierRank')
      .leftJoinAndSelect('lr.leaveType', 'leaveType')
      .where('lr.id = :id', { id });

    const roles: string[] = requester?.roles ?? [];
    const isSuperAdmin = roles.includes('SUPER_ADMIN');

    if (!isSuperAdmin) {
      if (requester?.unitId) {
        const unitIds = await this.getAccessibleUnitIds(requester.unitId);
        query.andWhere(
          '(user.unitId IN (:...unitIds) OR soldier.unitId IN (:...unitIds))',
          { unitIds },
        );
      } else if (requester?.id) {
        query.andWhere('lr.userId = :requesterId', { requesterId: requester.id });
      }
    }

    return query.getOne();
  }

  // ─────── Leave Request Management ────────
  async createLeaveRequest(createLeaveRequestDto: CreateLeaveRequestDto, requester: any) {
    if (
      createLeaveRequestDto.userId
      && requester?.id
      && createLeaveRequestDto.userId !== requester.id
    ) {
      throw new ForbiddenException('Bạn chỉ được tạo đơn cho chính mình');
    }

    const targetUserId = requester?.id;
    if (!targetUserId) {
      throw new ForbiddenException('Không xác định được người tạo đơn');
    }

    const targetUser = await this.userRepository.findOne({
      where: { id: targetUserId },
      relations: ['unit', 'unit.unitType'],
    });

    if (!targetUser) {
      throw new NotFoundException('Không tìm thấy quân nhân để tạo đơn nghỉ');
    }

    if (!targetUser.unitId) {
      throw new BadRequestException('Quân nhân chưa được gắn đơn vị');
    }

    if (requester?.unitId) {
      const unitIds = await this.getAccessibleUnitIds(requester.unitId);
      if (!unitIds.includes(targetUser.unitId)) {
        throw new ForbiddenException(
          'Bạn không có quyền tạo đơn cho quân nhân ngoài đơn vị được quản lý',
        );
      }
    }

    const leaveType = await this.leaveTypeRepository.findOne({
      where: { id: createLeaveRequestDto.leaveTypeId },
    });
    if (!leaveType) {
      throw new NotFoundException('Không tìm thấy loại nghỉ được chọn');
    }

    if (leaveType.requestMode === LeaveRequestMode.WEEKLY_PERCENTAGE) {
      if (!createLeaveRequestDto.weekNumber) {
        throw new BadRequestException('Đơn tranh thủ theo tuần phải có số tuần đăng ký');
      }

      if (createLeaveRequestDto.utilizationPercentage == null) {
        throw new BadRequestException('Đơn tranh thủ theo tuần phải có tỷ lệ phần trăm sử dụng');
      }

      const unitTypeCode = targetUser.unit?.unitType?.code;
      if (unitTypeCode && leaveType.unitTypeQuotaConfig?.length) {
        const quota = leaveType.unitTypeQuotaConfig.find(
          (item) => item.unitTypeCode === unitTypeCode,
        );
        if (quota && Number(createLeaveRequestDto.utilizationPercentage) > Number(quota.percentage)) {
          throw new BadRequestException(
            `Tỷ lệ tranh thủ vượt mức cho phép của loại đơn vị ${targetUser.unit?.unitType?.name}`,
          );
        }
      }
    }

    if (leaveType.code !== LeaveTypeEnum.TRANH_THU) {
      const currentYear = new Date(createLeaveRequestDto.startDate).getFullYear();
      const leaveBalance = await this.leaveBalanceRepository.findOne({
        where: {
          userId: targetUser.id,
          leaveTypeId: leaveType.id,
          year: currentYear,
        },
      });
      const remainingDays = leaveBalance
        ? Number(leaveBalance.totalDays) - Number(leaveBalance.usedDays)
        : Number(leaveType.defaultDays ?? 0);

      if (Number(createLeaveRequestDto.leaveDays) > remainingDays) {
        throw new BadRequestException(
          `Số ngày nghỉ vượt quá số ngày còn lại của ${leaveType.name}`,
        );
      }
    }

    const leaveRequest = this.leaveRequestRepository.create(
      {
        ...createLeaveRequestDto,
        userId: targetUser.id,
        weekNumber: createLeaveRequestDto.weekNumber,
        utilizationPercentage: createLeaveRequestDto.utilizationPercentage,
        status: LeaveRequestStatus.UNIT_PENDING,
        submittedUnitId: targetUser.unitId,
        submittedUnitLevel: targetUser.unit?.level,
      },
    );
    return await this.leaveRequestRepository.save(leaveRequest);
  }

  async batchCreateForSoldiers(dto: BatchCreateSoldierLeaveRequestDto, requester: any) {
    const leaveType = await this.leaveTypeRepository.findOne({
      where: { id: dto.leaveTypeId },
    });
    if (!leaveType) {
      throw new NotFoundException('Không tìm thấy loại nghỉ được chọn');
    }

    const results: LeaveRequest[] = [];
    for (const soldierId of dto.soldierIds) {
      const soldier = await this.soldierRepository.findOne({
        where: { id: soldierId },
        relations: ['unit'],
      });
      if (!soldier) continue;

      // Kiểm tra quyền truy cập đơn vị
      const requesterRoles: string[] = requester?.roles ?? [];
      const isSuperAdmin = requesterRoles.includes('SUPER_ADMIN');
      if (!isSuperAdmin && requester?.unitId) {
        const unitIds = await this.getAccessibleUnitIds(requester.unitId);
        if (!unitIds.includes(soldier.unitId)) continue;
      }

      // Kiểm tra ngày phép còn lại từ Soldier entity
      if (leaveType.code !== LeaveTypeEnum.TRANH_THU) {
        const remaining = Number(soldier.totalLeaveDays) - Number(soldier.usedLeaveDays);
        if (Number(dto.leaveDays) > remaining) continue;
      }

      const leaveRequest = this.leaveRequestRepository.create({
        soldierId: soldier.id,
        leaveTypeId: dto.leaveTypeId,
        startDate: new Date(dto.startDate),
        endDate: new Date(dto.endDate),
        leaveDays: dto.leaveDays,
        reason: dto.reason,
        notes: dto.notes,
        weekNumber: dto.weekNumber,
        utilizationPercentage: dto.utilizationPercentage,
        status: LeaveRequestStatus.UNIT_PENDING,
        submittedUnitId: soldier.unitId,
        submittedUnitLevel: soldier.unit?.level,
      });
      results.push(await this.leaveRequestRepository.save(leaveRequest));
    }
    return results;
  }

  async findAllLeaveRequests(
    requester: any,
    filters?: { userId?: string; status?: LeaveRequestStatus; soldierId?: string; unitId?: string },
  ) {
    const query = this.leaveRequestRepository
      .createQueryBuilder('lr')
      .leftJoinAndSelect('lr.user', 'user')
      .leftJoinAndSelect('user.unit', 'userUnit')
      .leftJoinAndSelect('user.rank', 'userRank')
      .leftJoinAndSelect('lr.soldier', 'soldier')
      .leftJoinAndSelect('soldier.unit', 'soldierUnit')
      .leftJoinAndSelect('soldier.rank', 'soldierRank')
      .leftJoinAndSelect('lr.leaveType', 'leaveType');

    const roles: string[] = requester?.roles ?? [];
    const isSuperAdmin = roles.includes('SUPER_ADMIN');
    if (!isSuperAdmin) {
      if (requester?.unitId) {
        const unitIds = await this.getAccessibleUnitIds(requester.unitId);
        query.andWhere(
          '(user.unitId IN (:...unitIds) OR soldier.unitId IN (:...unitIds))',
          { unitIds },
        );
      } else if (requester?.id) {
        query.andWhere('lr.userId = :requesterId', { requesterId: requester.id });
      }
    }
    
    if (filters?.userId) {
      query.andWhere('lr.userId = :userId', { userId: filters.userId });
    }

    if (filters?.soldierId) {
      query.andWhere('lr.soldierId = :soldierId', { soldierId: filters.soldierId });
    }

    if (filters?.unitId) {
      query.andWhere(
        '(user.unitId = :unitId OR soldier.unitId = :unitId)',
        { unitId: filters.unitId },
      );
    }
    
    if (filters?.status) {
      query.andWhere('lr.status = :status', { status: filters.status });
    }

    return await query.orderBy('lr.createdAt', 'DESC').getMany();
  }

  async findOneLeaveRequest(id: string, requester: any) {
    return this.findLeaveRequestInScope(id, requester);
  }

  async updateLeaveRequest(
    id: string,
    updateLeaveRequestDto: UpdateLeaveRequestDto,
    requester: any,
  ) {
    const existing = await this.findLeaveRequestInScope(id, requester);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy đơn nghỉ hoặc không có quyền truy cập');
    }

    if (existing.status === LeaveRequestStatus.APPROVED) {
      throw new BadRequestException('Không thể chỉnh sửa đơn đã được ADMIN duyệt');
    }

    await this.leaveRequestRepository.update(id, updateLeaveRequestDto);
    return await this.findOneLeaveRequest(id, requester);
  }

  async unitApproveLeaveRequest(
    id: string,
    unitApproveLeaveRequestDto: UnitApproveLeaveRequestDto,
    requester: any,
  ) {
    const existing = await this.findLeaveRequestInScope(id, requester);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy đơn nghỉ hoặc không có quyền truy cập');
    }

    if (existing.status !== LeaveRequestStatus.UNIT_PENDING) {
      throw new BadRequestException('Đơn nghỉ không ở trạng thái chờ duyệt cấp đơn vị');
    }

    await this.leaveRequestRepository.update(id, {
      status: LeaveRequestStatus.UNIT_APPROVED,
      unitApprovedBy: unitApproveLeaveRequestDto.approvedBy || requester?.id,
      unitApprovedDate: new Date(),
      unitApprovalNotes: unitApproveLeaveRequestDto.approvalNotes,
    });

    return this.findOneLeaveRequest(id, requester);
  }

  async approveLeaveRequest(
    id: string,
    approveLeaveRequestDto: ApproveLeaveRequestDto,
    requester: any,
  ) {
    const existing = await this.findLeaveRequestInScope(id, requester);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy đơn nghỉ hoặc không có quyền truy cập');
    }

    if (existing.status !== LeaveRequestStatus.UNIT_APPROVED) {
      throw new BadRequestException('Đơn nghỉ phải được duyệt cấp đơn vị trước khi ADMIN duyệt');
    }

    const updateData = {
      status: LeaveRequestStatus.APPROVED,
      approvedBy: approveLeaveRequestDto.approvedBy || requester?.id,
      approvedDate: new Date(),
      approvalNotes: approveLeaveRequestDto.approvalNotes,
    };

    await this.leaveRequestRepository.update(id, updateData);

    // Update leave balance
    const leaveRequest = await this.findOneLeaveRequest(id, requester);
    if (leaveRequest?.leaveTypeId) {
      await this.leaveBalanceRepository.increment(
        { userId: leaveRequest.userId, leaveTypeId: leaveRequest.leaveTypeId },
        'usedDays',
        leaveRequest.leaveDays,
      );
    }

    return await this.findOneLeaveRequest(id, requester);
  }

  async rejectLeaveRequest(
    id: string,
    rejectLeaveRequestDto: RejectLeaveRequestDto,
    requester: any,
  ) {
    const existing = await this.findLeaveRequestInScope(id, requester);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy đơn nghỉ hoặc không có quyền truy cập');
    }

    const updateData = {
      status: LeaveRequestStatus.REJECTED,
      approvedBy: rejectLeaveRequestDto.approvedBy || requester?.id,
      approvedDate: new Date(),
      approvalNotes: rejectLeaveRequestDto.approvalNotes,
    };

    await this.leaveRequestRepository.update(id, updateData);
    return await this.findOneLeaveRequest(id, requester);
  }

  async removeLeaveRequest(id: string, requester: any) {
    const existing = await this.findLeaveRequestInScope(id, requester);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy đơn nghỉ hoặc không có quyền truy cập');
    }
    return await this.leaveRequestRepository.delete(id);
  }

  // ─────── Leave Balance Management ────────
  async createLeaveBalance(createLeaveBalanceDto: CreateLeaveBalanceDto) {
    const leaveBalance = this.leaveBalanceRepository.create(
      createLeaveBalanceDto,
    );
    return await this.leaveBalanceRepository.save(leaveBalance);
  }

  async findAllLeaveBalances(filters?: { userId?: string; year?: number }) {
    const query = this.leaveBalanceRepository.createQueryBuilder('lb');

    if (filters?.userId) {
      query.andWhere('lb.userId = :userId', { userId: filters.userId });
    }

    if (filters?.year) {
      query.andWhere('lb.year = :year', { year: filters.year });
    }

    return await query
      .leftJoinAndSelect('lb.user', 'user')
      .leftJoinAndSelect('lb.leaveType', 'leaveType')
      .orderBy('lb.year', 'DESC')
      .addOrderBy('lb.leaveType.orderIndex', 'ASC')
      .getMany();
  }

  async findOneLeaveBalance(id: string) {
    return await this.leaveBalanceRepository.findOne({
      where: { id },
      relations: ['user', 'leaveType'],
    });
  }

  async updateLeaveBalance(
    id: string,
    updateLeaveBalanceDto: UpdateLeaveBalanceDto,
  ) {
    await this.leaveBalanceRepository.update(id, updateLeaveBalanceDto);
    return await this.findOneLeaveBalance(id);
  }

  async removeLeaveBalance(id: string) {
    return await this.leaveBalanceRepository.delete(id);
  }

  // ─────── Helper Methods ────────
  async getUserLeaveBalance(userId: string, leaveTypeId: string, year: number) {
    return await this.leaveBalanceRepository.findOne({
      where: { userId, leaveTypeId, year },
    });
  }

  async getRemainingLeaveDays(
    userId: string,
    leaveTypeId: string,
    year: number,
  ) {
    const balance = await this.getUserLeaveBalance(userId, leaveTypeId, year);
    if (!balance) return 0;
    return balance.totalDays - balance.usedDays;
  }
}
