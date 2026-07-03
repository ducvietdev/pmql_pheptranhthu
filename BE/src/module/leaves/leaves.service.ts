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
  BatchApproveLeaveRequestDto,
  BatchRejectLeaveRequestDto,
  SignLeaveRequestDto,
} from './dto/leave-request.dto';
import {
  CreateLeaveBalanceDto,
  UpdateLeaveBalanceDto,
} from './dto/leave-balance.dto';
import * as ExcelJS from 'exceljs';
import { Document, Paragraph, TextRun, Packer, AlignmentType } from 'docx';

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
    const isSuperAdmin = roles.includes('SUPER_ADMIN') || (roles.includes('ADMIN') && !requester?.unitId);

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

    // Cấp trên trực tiếp của quân nhân (chỉ huy đơn vị của chính quân nhân) là người duyệt đầu tiên
    const currentApprovingUnitId = targetUser.unitId;

    const leaveRequest = this.leaveRequestRepository.create(
      {
        ...createLeaveRequestDto,
        userId: targetUser.id,
        weekNumber: createLeaveRequestDto.weekNumber,
        utilizationPercentage: createLeaveRequestDto.utilizationPercentage,
        status: LeaveRequestStatus.UNIT_PENDING,
        submittedUnitId: targetUser.unitId,
        submittedUnitLevel: targetUser.unit?.level,
        currentApprovingUnitId,
        approvalHistory: [],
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
    const items = dto.requests ?? (dto.soldierIds?.map(id => ({
      soldierId: id,
      startDate: dto.startDate!,
      endDate: dto.endDate!,
      leaveDays: dto.leaveDays!,
      reason: dto.reason,
      notes: dto.notes,
      weekNumber: dto.weekNumber,
      utilizationPercentage: dto.utilizationPercentage,
    })) || []);

    for (const item of items) {
      const soldierId = item.soldierId;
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
        if (Number(item.leaveDays) > remaining) continue;
      }

      // Cấp trên trực tiếp của quân nhân (chỉ huy đơn vị của chính quân nhân) là người duyệt đầu tiên
      const currentApprovingUnitId = soldier.unitId;

      const leaveRequest = this.leaveRequestRepository.create({
        soldierId: soldier.id,
        leaveTypeId: dto.leaveTypeId,
        startDate: item.startDate,
        endDate: item.endDate,
        leaveDays: item.leaveDays,
        reason: item.reason,
        notes: item.notes,
        weekNumber: item.weekNumber,
        utilizationPercentage: item.utilizationPercentage,
        status: LeaveRequestStatus.UNIT_PENDING,
        submittedUnitId: soldier.unitId,
        submittedUnitLevel: soldier.unit?.level,
        currentApprovingUnitId,
        approvalHistory: [],
      });
      results.push(await this.leaveRequestRepository.save(leaveRequest));
    }
    return results;
  }

  async findAllLeaveRequests(
    requester: any,
    filters?: { 
      userId?: string; 
      status?: LeaveRequestStatus; 
      soldierId?: string; 
      unitId?: string;
      fromDate?: string;
      toDate?: string;
    },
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
    const isSuperAdmin = roles.includes('SUPER_ADMIN') || (roles.includes('ADMIN') && !requester?.unitId);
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
      const unitIds = await this.getAccessibleUnitIds(filters.unitId);
      query.andWhere(
        '(user.unitId IN (:...filterUnitIds) OR soldier.unitId IN (:...filterUnitIds))',
        { filterUnitIds: unitIds },
      );
    }
    
    if (filters?.status) {
      query.andWhere('lr.status = :status', { status: filters.status });
    }

    if (filters?.fromDate) {
      query.andWhere('lr.startDate >= :fromDate', { fromDate: `${filters.fromDate} 00:00:00` });
    }

    if (filters?.toDate) {
      query.andWhere('lr.startDate <= :toDate', { toDate: `${filters.toDate} 23:59:59` });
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
    return this.approveLeaveRequest(id, unitApproveLeaveRequestDto, requester);
  }

  async approveLeaveRequest(
    id: string,
    approveLeaveRequestDto: ApproveLeaveRequestDto,
    requester: any,
  ) {
    const existing = await this.findLeaveRequestInScope(id, requester);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy đơn đăng ký hoặc bạn không có quyền truy cập đơn này.');
    }

    const approvableStatuses = [
      LeaveRequestStatus.UNIT_PENDING,
      LeaveRequestStatus.UNIT_APPROVED,
      LeaveRequestStatus.PENDING_ADMIN_APPROVAL,
    ];
    if (!approvableStatuses.includes(existing.status)) {
      throw new BadRequestException('Đơn hiện không ở trạng thái có thể phê duyệt.');
    }

    // ADMIN/SUPER_ADMIN không gắn đơn vị = cấp phê duyệt cuối cùng (cơ quan ADMIN)
    const isFinalApprover = requester?.roles?.includes('SUPER_ADMIN') || (requester?.roles?.includes('ADMIN') && !requester?.unitId);
    const history = existing.approvalHistory || [];

    // Bước 2: Đơn đã duyệt xong tất cả các cấp đơn vị, chờ ADMIN phê duyệt cuối cùng
    if (existing.status === LeaveRequestStatus.PENDING_ADMIN_APPROVAL) {
      if (!isFinalApprover) {
        throw new ForbiddenException('Đơn đã duyệt xong cấp đơn vị, chỉ cơ quan ADMIN mới có quyền phê duyệt bước này.');
      }

      history.push({
        unitId: null,
        unitName: 'ADMIN',
        approvedBy: approveLeaveRequestDto.approvedBy || requester?.id,
        approvedAt: new Date().toISOString(),
        notes: approveLeaveRequestDto.approvalNotes || '',
        action: 'APPROVED',
      });

      await this.leaveRequestRepository.update(id, {
        status: LeaveRequestStatus.APPROVED,
        currentApprovingUnitId: null,
        approvalHistory: history,
        approvedBy: approveLeaveRequestDto.approvedBy || requester?.id,
        approvedDate: new Date(),
        approvalNotes: approveLeaveRequestDto.approvalNotes,
      });

      if (existing.leaveTypeId) {
        await this.leaveBalanceRepository.increment(
          { userId: existing.userId, leaveTypeId: existing.leaveTypeId },
          'usedDays',
          existing.leaveDays,
        );
      }

      return await this.findOneLeaveRequest(id, requester);
    }

    // Bước 1: Duyệt tuần tự qua từng cấp đơn vị, bắt đầu từ cấp trên trực tiếp của người xin
    const currentUnitId = existing.currentApprovingUnitId;
    if (!currentUnitId) {
      throw new BadRequestException('Đơn này đã hoàn tất quy trình phê duyệt tại đơn vị.');
    }

    if (isFinalApprover) {
      throw new ForbiddenException('Đơn phải được duyệt tuần tự qua các cấp đơn vị trước khi chuyển lên ADMIN phê duyệt.');
    }

    if (requester?.unitId !== currentUnitId) {
      throw new ForbiddenException('Bạn không thuộc đơn vị đang được giao quyền phê duyệt đơn này.');
    }

    const currentUnit = await this.unitRepository.findOne({ where: { id: currentUnitId } });
    history.push({
      unitId: currentUnitId,
      unitName: currentUnit?.name || '',
      approvedBy: approveLeaveRequestDto.approvedBy || requester?.id,
      approvedAt: new Date().toISOString(),
      notes: approveLeaveRequestDto.approvalNotes || '',
      action: 'UNIT_APPROVED',
    });

    // Còn cấp trên → chuyển quyền duyệt lên cấp trên kế tiếp; hết cấp trên → chuyển sang chờ ADMIN phê duyệt
    const parentUnitId = currentUnit?.parentId || null;
    const nextStatus = parentUnitId ? LeaveRequestStatus.UNIT_APPROVED : LeaveRequestStatus.PENDING_ADMIN_APPROVAL;

    await this.leaveRequestRepository.update(id, {
      status: nextStatus,
      currentApprovingUnitId: parentUnitId,
      approvalHistory: history,
      approvalNotes: approveLeaveRequestDto.approvalNotes,
    });

    return await this.findOneLeaveRequest(id, requester);
  }

  async signLeaveRequest(id: string, signLeaveRequestDto: SignLeaveRequestDto, requester: any) {
    const existing = await this.findLeaveRequestInScope(id, requester);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy đơn hoặc không có quyền truy cập.');
    }

    if (existing.status !== LeaveRequestStatus.APPROVED) {
      throw new BadRequestException('Chỉ có thể xác nhận thủ trưởng đã ký sau khi ADMIN đã phê duyệt đơn.');
    }

    await this.leaveRequestRepository.update(id, {
      status: LeaveRequestStatus.SIGNED,
      signedBy: signLeaveRequestDto.signedBy || requester?.id,
      signedDate: new Date(),
    });

    return await this.findOneLeaveRequest(id, requester);
  }

  async forwardLeaveRequest(id: string, requester: any) {
    const existing = await this.findLeaveRequestInScope(id, requester);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy đơn hoặc không có quyền truy cập.');
    }

    if (existing.status !== LeaveRequestStatus.UNIT_APPROVED) {
      throw new BadRequestException('Đơn phải được phê duyệt tại đơn vị trước khi chuyển tiếp lên cấp trên.');
    }

    const currentUnitId = existing.currentApprovingUnitId;
    if (!currentUnitId) {
      throw new BadRequestException('Không tìm thấy đơn vị xử lý hiện tại.');
    }

    const isSuperAdmin = requester?.roles?.includes('SUPER_ADMIN') || (requester?.roles?.includes('ADMIN') && !requester?.unitId);
    if (!isSuperAdmin) {
      if (!currentUnitId || requester?.unitId !== currentUnitId) {
        throw new ForbiddenException('Đơn này đang chờ xử lý tại đơn vị khác.');
      }
    }

    const currentUnit = await this.unitRepository.findOne({ where: { id: currentUnitId } });
    const nextApprovingUnitId = currentUnit?.parentId || null;

    if (!nextApprovingUnitId) {
      throw new BadRequestException('Đơn đã ở cấp cao nhất, không thể chuyển tiếp thêm.');
    }

    const history = existing.approvalHistory || [];
    history.push({
      unitId: currentUnitId,
      unitName: currentUnit?.name || '',
      approvedBy: requester?.id,
      approvedAt: new Date().toISOString(),
      notes: 'Chuyển lên cấp trên',
      action: 'FORWARDED'
    });

    await this.leaveRequestRepository.update(id, {
      status: LeaveRequestStatus.UNIT_PENDING,
      currentApprovingUnitId: nextApprovingUnitId,
      approvalHistory: history,
    });

    return await this.findOneLeaveRequest(id, requester);
  }

  async batchForwardLeaveRequests(dto: { ids: string[] }, requester: any) {
    const results: LeaveRequest[] = [];
    for (const id of dto.ids) {
      try {
        const res = await this.forwardLeaveRequest(id, requester);
        if (res) results.push(res);
      } catch (err) {
        console.error(`Batch forward failed for ${id}:`, err.message);
      }
    }
    return results;
  }

  async rejectLeaveRequest(
    id: string,
    rejectLeaveRequestDto: RejectLeaveRequestDto,
    requester: any,
  ) {
    const existing = await this.findLeaveRequestInScope(id, requester);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy đơn hoặc không có quyền truy cập.');
    }

    const rejectableStatuses = [
      LeaveRequestStatus.UNIT_PENDING,
      LeaveRequestStatus.UNIT_APPROVED,
      LeaveRequestStatus.PENDING_ADMIN_APPROVAL,
    ];
    if (!rejectableStatuses.includes(existing.status)) {
      throw new BadRequestException('Đơn hiện không ở trạng thái có thể từ chối.');
    }

    const currentUnitId = existing.currentApprovingUnitId;
    const isFinalApprover = requester?.roles?.includes('SUPER_ADMIN') || (requester?.roles?.includes('ADMIN') && !requester?.unitId);
    if (existing.status === LeaveRequestStatus.PENDING_ADMIN_APPROVAL) {
      if (!isFinalApprover) {
        throw new ForbiddenException('Đơn đã duyệt xong cấp đơn vị, chỉ cơ quan ADMIN mới có quyền từ chối bước này.');
      }
    } else if (!currentUnitId || requester?.unitId !== currentUnitId) {
      throw new ForbiddenException('Bạn không thuộc đơn vị đang được quyền xử lý đơn này.');
    }

    const history = existing.approvalHistory || [];
    history.push({
      unitId: existing.currentApprovingUnitId,
      approvedBy: rejectLeaveRequestDto.approvedBy || requester?.id,
      approvedAt: new Date().toISOString(),
      notes: rejectLeaveRequestDto.approvalNotes || '',
      action: 'REJECTED'
    });

    const updateData = {
      status: LeaveRequestStatus.REJECTED,
      currentApprovingUnitId: null,
      approvalHistory: history,
      approvedBy: rejectLeaveRequestDto.approvedBy || requester?.id,
      approvedDate: new Date(),
      approvalNotes: rejectLeaveRequestDto.approvalNotes,
    };

    await this.leaveRequestRepository.update(id, updateData);
    return await this.findOneLeaveRequest(id, requester);
  }

  async batchApproveLeaveRequests(dto: BatchApproveLeaveRequestDto, requester: any) {
    const results: LeaveRequest[] = [];
    for (const id of dto.ids) {
      try {
        const res = await this.approveLeaveRequest(id, {
          approvedBy: dto.approvedBy,
          approvalNotes: dto.approvalNotes
        }, requester);
        if (res) results.push(res);
      } catch (err) {
        console.error(`Batch approve failed for ${id}:`, err.message);
      }
    }
    return results;
  }

  async batchRejectLeaveRequests(dto: BatchRejectLeaveRequestDto, requester: any) {
    const results: LeaveRequest[] = [];
    for (const id of dto.ids) {
      try {
        const res = await this.rejectLeaveRequest(id, {
          approvedBy: dto.approvedBy,
          approvalNotes: dto.approvalNotes
        }, requester);
        if (res) results.push(res);
      } catch (err) {
        console.error(`Batch reject failed for ${id}:`, err.message);
      }
    }
    return results;
  }

  async removeLeaveRequest(id: string, requester: any) {
    const existing = await this.findLeaveRequestInScope(id, requester);
    if (!existing) {
      throw new NotFoundException('Không tìm thấy đơn hoặc không có quyền xóa.');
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

  // ─────── Export ────────
  async exportWord(id: string, requester: any): Promise<Buffer> {
    const existing = await this.findLeaveRequestInScope(id, requester);
    if (!existing) throw new NotFoundException('Không tìm thấy đơn nghỉ');
    if (![LeaveRequestStatus.APPROVED, LeaveRequestStatus.SIGNED].includes(existing.status)) {
      throw new BadRequestException('Chỉ có thể in đơn sau khi đã được ADMIN phê duyệt.');
    }

    const doc = new Document({
      sections: [{
        properties: {},
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'ĐƠN XIN NGHỈ', bold: true, size: 32 })],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({ text: `Kính gửi: Chỉ huy các cấp` }),
          new Paragraph({ text: `Tên tôi là: ${existing.soldier?.fullName || ((existing.user?.lastName || '') + ' ' + (existing.user?.firstName || '')).trim()}` }),
          new Paragraph({ text: `Đơn vị: ${existing.soldier?.unit?.name || existing.user?.unit?.name || ''}` }),
          new Paragraph({ text: `Lý do: ${existing.reason || ''}` }),
          new Paragraph({ text: `Số ngày nghỉ: ${existing.leaveDays} ngày` }),
          new Paragraph({ text: `Trạng thái: ${existing.status}` }),
        ],
      }],
    });
    
    return await Packer.toBuffer(doc);
  }

  async batchExportWord(ids: string[], requester: any): Promise<Buffer> {
    const query = this.leaveRequestRepository
      .createQueryBuilder('lr')
      .leftJoinAndSelect('lr.soldier', 'soldier')
      .leftJoinAndSelect('soldier.unit', 'unit')
      .leftJoinAndSelect('soldier.rank', 'rank')
      .leftJoinAndSelect('lr.user', 'user')
      .leftJoinAndSelect('user.unit', 'uUnit')
      .leftJoinAndSelect('user.rank', 'uRank')
      .leftJoinAndSelect('lr.leaveType', 'leaveType')
      .where('lr.id IN (:...ids)', { ids })
      .andWhere('lr.status IN (:...statuses)', {
        statuses: [LeaveRequestStatus.APPROVED, LeaveRequestStatus.SIGNED],
      });

    const requests = await query.getMany();
    if (requests.length === 0) {
      throw new NotFoundException('Không có đơn nào đủ điều kiện in (đơn phải được ADMIN phê duyệt trước).');
    }

    // Create a table-based document for signing
    const { Table, TableRow, TableCell, WidthType, BorderStyle } = require('docx');
    
    const rows = [
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'STT', bold: true })], alignment: AlignmentType.CENTER })], width: { size: 5, type: WidthType.PERCENTAGE } }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Họ và tên', bold: true })], alignment: AlignmentType.CENTER })], width: { size: 25, type: WidthType.PERCENTAGE } }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Cấp bậc', bold: true })], alignment: AlignmentType.CENTER })], width: { size: 10, type: WidthType.PERCENTAGE } }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Đơn vị', bold: true })], alignment: AlignmentType.CENTER })], width: { size: 15, type: WidthType.PERCENTAGE } }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Thời gian nghỉ', bold: true })], alignment: AlignmentType.CENTER })], width: { size: 25, type: WidthType.PERCENTAGE } }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Lý do/Ghi chú', bold: true })], alignment: AlignmentType.CENTER })], width: { size: 20, type: WidthType.PERCENTAGE } }),
        ],
      }),
    ];

    requests.forEach((req, index) => {
      const soldier = req.soldier;
      const user = req.user;
      const fullName = soldier?.fullName || (user ? `${user.lastName || ''} ${user.firstName || ''}`.trim() : '');
      const rank = soldier?.rank?.name || user?.rank?.name || '';
      const unit = soldier?.unit?.name || user?.unit?.name || '';
      const period = `${require('dayjs')(req.startDate).format('DD/MM/YY')} - ${require('dayjs')(req.endDate).format('DD/MM/YY')}`;

      rows.push(new TableRow({
        children: [
          new TableCell({ children: [new Paragraph({ text: (index + 1).toString(), alignment: AlignmentType.CENTER })] }),
          new TableCell({ children: [new Paragraph({ text: fullName })] }),
          new TableCell({ children: [new Paragraph({ text: rank, alignment: AlignmentType.CENTER })] }),
          new TableCell({ children: [new Paragraph({ text: unit, alignment: AlignmentType.CENTER })] }),
          new TableCell({ children: [new Paragraph({ text: period, alignment: AlignmentType.CENTER })] }),
          new TableCell({ children: [new Paragraph({ text: req.reason || req.notes || '' })] }),
        ],
      }));
    });

    const doc = new Document({
      sections: [{
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'DANH SÁCH QUÂN NHÂN ĐĂNG KÝ NGHỈ', bold: true, size: 28 })],
          }),
          new Paragraph({ text: '' }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows,
          }),
          new Paragraph({ text: '' }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: `Ngày .... tháng .... năm 20...`, italics: true })],
          }),
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: 'THỦ TRƯỞNG ĐƠN VỊ', bold: true })],
          }),
        ],
      }],
    });

    return await Packer.toBuffer(doc);
  }

  async exportExcel(id: string, requester: any): Promise<Buffer> {
    const existing = await this.findLeaveRequestInScope(id, requester);
    if (!existing) throw new NotFoundException('Không tìm thấy đơn nghỉ');
    if (![LeaveRequestStatus.APPROVED, LeaveRequestStatus.SIGNED].includes(existing.status)) {
      throw new BadRequestException('Chỉ có thể in đơn sau khi đã được ADMIN phê duyệt.');
    }

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Don Xin Nghi');
    
    sheet.columns = [
      { header: 'Trường', key: 'field', width: 30 },
      { header: 'Giá trị', key: 'value', width: 50 },
    ];
    
    sheet.addRow({ field: 'Họ tên', value: existing.soldier?.fullName || ((existing.user?.lastName || '') + ' ' + (existing.user?.firstName || '')).trim() });
    sheet.addRow({ field: 'Đơn vị', value: existing.soldier?.unit?.name || existing.user?.unit?.name || '' });
    sheet.addRow({ field: 'Lý do', value: existing.reason || '' });
    sheet.addRow({ field: 'Thời gian', value: `${existing.startDate} đến ${existing.endDate}` });
    sheet.addRow({ field: 'Trạng thái', value: existing.status });
    
    const uint8Array = await workbook.xlsx.writeBuffer();
    return Buffer.from(uint8Array);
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
