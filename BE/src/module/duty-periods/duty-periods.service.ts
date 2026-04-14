import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DutyPeriod, DutyPeriodStatus } from '../../entity/duty-period.entity';
import { DutyReport, DutyReportStatus } from '../../entity/duty-report.entity';
import { DutyAssignment } from '../../entity/duty-assignment.entity';
import { Unit } from '../../entity/unit.entity';
import { Soldier } from '../../entity/soldier.entity';
import {
  CreateDutyPeriodDto,
  UpdateDutyPeriodDto,
  CreateDutyReportDto,
  UpdateDutyReportDto,
  CreateDutyAssignmentDto,
} from './dto/duty-period.dto';

interface RequestUser {
  id: string;
  unitId?: string | null;
  roles?: string[];
}

@Injectable()
export class DutyPeriodsService {
  constructor(
    @InjectRepository(DutyPeriod)
    private readonly dutyPeriodRepo: Repository<DutyPeriod>,
    @InjectRepository(DutyReport)
    private readonly dutyReportRepo: Repository<DutyReport>,
    @InjectRepository(DutyAssignment)
    private readonly dutyAssignmentRepo: Repository<DutyAssignment>,
    @InjectRepository(Unit)
    private readonly unitRepo: Repository<Unit>,
    @InjectRepository(Soldier)
    private readonly soldierRepo: Repository<Soldier>,
  ) {}

  private isAdminUser(user: RequestUser) {
    const roles = user?.roles ?? [];
    return roles.includes('SUPER_ADMIN') || roles.includes('SUPERADMIN') || roles.includes('ADMIN');
  }

  private ensureUserUnit(user: RequestUser) {
    if (!user?.unitId) {
      throw new ForbiddenException('Tài khoản USER chưa được gán đơn vị');
    }
    return user.unitId;
  }

  private validateReportStrength(reportedStrength: number, totalStrength: number) {
    if (reportedStrength < 0 || totalStrength < 0) {
      throw new BadRequestException('Quân số không được âm');
    }
    if (reportedStrength > totalStrength) {
      throw new BadRequestException('Quân số trực không được lớn hơn tổng quân số');
    }
  }

  // ──── DutyPeriod CRUD ────────────────────────────────────────────────────

  async findAllPeriods() {
    return this.dutyPeriodRepo.find({
      order: { startDate: 'DESC' },
    });
  }

  async findOnePeriod(id: string) {
    const period = await this.dutyPeriodRepo.findOne({
      where: { id },
      relations: ['reports', 'reports.unit'],
    });
    if (!period) throw new NotFoundException('Không tìm thấy đợt trực');
    return period;
  }

  async createPeriod(dto: CreateDutyPeriodDto) {
    if (new Date(dto.endDate) < new Date(dto.startDate)) {
      throw new BadRequestException('Ngày kết thúc phải sau ngày bắt đầu');
    }
    const entity = this.dutyPeriodRepo.create({
      ...dto,
      startDate: new Date(dto.startDate),
      endDate: new Date(dto.endDate),
      status: dto.status ?? DutyPeriodStatus.UPCOMING,
    });
    return this.dutyPeriodRepo.save(entity);
  }

  async updatePeriod(id: string, dto: UpdateDutyPeriodDto) {
    const existing = await this.dutyPeriodRepo.findOne({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy đợt trực');

    const startDate = dto.startDate ? new Date(dto.startDate) : existing.startDate;
    const endDate = dto.endDate ? new Date(dto.endDate) : existing.endDate;
    if (endDate < startDate) {
      throw new BadRequestException('Ngày kết thúc phải sau ngày bắt đầu');
    }

    Object.assign(existing, {
      ...dto,
      startDate,
      endDate,
    });
    return this.dutyPeriodRepo.save(existing);
  }

  async removePeriod(id: string) {
    const existing = await this.dutyPeriodRepo.findOne({ where: { id } });
    if (!existing) throw new NotFoundException('Không tìm thấy đợt trực');
    await this.dutyPeriodRepo.delete(id);
    return { message: 'Đã xóa đợt trực' };
  }

  // ──── DutyReport CRUD ────────────────────────────────────────────────────

  async findAllReports(dutyPeriodId: string, user: RequestUser) {
    const period = await this.dutyPeriodRepo.findOne({ where: { id: dutyPeriodId } });
    if (!period) throw new NotFoundException('Không tìm thấy đợt trực');

    const isAdmin = this.isAdminUser(user);
    const scopedUnitId = isAdmin ? undefined : this.ensureUserUnit(user);

    // Load all units
    const units = await this.unitRepo.find({
      where: scopedUnitId ? { id: scopedUnitId } : undefined,
      order: { level: 'ASC', code: 'ASC' },
      relations: ['unitType'],
    });

    // Load submitted reports
    const submittedReports = await this.dutyReportRepo.find({
      where: {
        dutyPeriodId,
        ...(scopedUnitId ? { unitId: scopedUnitId } : {}),
      },
      relations: ['unit', 'unit.unitType'],
    });
    const submittedByUnitId = new Map(submittedReports.map((r) => [r.unitId, r]));

    // Return merged list: submitted reports + PENDING placeholders for others
    return units.map((unit) => {
      const report = submittedByUnitId.get(unit.id);
      if (report) return report;
      // Virtual pending placeholder
      return {
        id: null,
        dutyPeriodId,
        unitId: unit.id,
        unit,
        reportedStrength: 0,
        totalStrength: 0,
        dutyPercentage: 0,
        status: DutyReportStatus.PENDING,
        submittedAt: null,
        notes: null,
        createdAt: null,
        updatedAt: null,
      };
    });
  }

  async upsertReport(dto: CreateDutyReportDto, user: RequestUser) {
    const period = await this.dutyPeriodRepo.findOne({ where: { id: dto.dutyPeriodId } });
    if (!period) throw new NotFoundException('Không tìm thấy đợt trực');

    if (this.isAdminUser(user)) {
      throw new ForbiddenException('ADMIN/SUPERADMIN chỉ theo dõi và phê duyệt báo cáo');
    }

    const userUnitId = this.ensureUserUnit(user);
    if (dto.unitId !== userUnitId) {
      throw new ForbiddenException('Bạn chỉ được nộp báo cáo cho đơn vị của mình');
    }

    this.validateReportStrength(dto.reportedStrength, dto.totalStrength);

    const unit = await this.unitRepo.findOne({ where: { id: dto.unitId } });
    if (!unit) throw new NotFoundException('Không tìm thấy đơn vị');

    const dutyPercentage =
      dto.totalStrength > 0
        ? Math.round((dto.reportedStrength / dto.totalStrength) * 10000) / 100
        : 0;

    let report = await this.dutyReportRepo.findOne({
      where: { dutyPeriodId: dto.dutyPeriodId, unitId: dto.unitId },
    });

    if (report) {
      if (report.status === DutyReportStatus.APPROVED) {
        throw new BadRequestException('Báo cáo đã được phê duyệt, không thể chỉnh sửa');
      }
      Object.assign(report, {
        reportedStrength: dto.reportedStrength,
        totalStrength: dto.totalStrength,
        dutyPercentage,
        status: DutyReportStatus.SUBMITTED,
        submittedAt: new Date(),
        notes: dto.notes,
      });
    } else {
      report = this.dutyReportRepo.create({
        ...dto,
        dutyPercentage,
        status: DutyReportStatus.SUBMITTED,
        submittedAt: new Date(),
      });
    }
    return this.dutyReportRepo.save(report);
  }

  async updateReport(id: string, dto: UpdateDutyReportDto, user: RequestUser) {
    const report = await this.dutyReportRepo.findOne({ where: { id } });
    if (!report) throw new NotFoundException('Không tìm thấy báo cáo');

    if (this.isAdminUser(user)) {
      throw new ForbiddenException('ADMIN/SUPERADMIN chỉ theo dõi và phê duyệt báo cáo');
    }

    const userUnitId = this.ensureUserUnit(user);
    if (report.unitId !== userUnitId) {
      throw new ForbiddenException('Bạn chỉ được cập nhật báo cáo của đơn vị mình');
    }

    if (report.status === DutyReportStatus.APPROVED) {
      throw new BadRequestException('Báo cáo đã được phê duyệt, không thể chỉnh sửa');
    }

    const reportedStrength = dto.reportedStrength ?? report.reportedStrength;
    const totalStrength = dto.totalStrength ?? report.totalStrength;
    this.validateReportStrength(reportedStrength, totalStrength);
    const dutyPercentage =
      totalStrength > 0
        ? Math.round((reportedStrength / totalStrength) * 10000) / 100
        : 0;

    Object.assign(report, {
      ...dto,
      reportedStrength,
      totalStrength,
      dutyPercentage,
      status: DutyReportStatus.SUBMITTED,
      submittedAt: new Date(),
    });
    return this.dutyReportRepo.save(report);
  }

  async deleteReport(id: string) {
    const report = await this.dutyReportRepo.findOne({ where: { id } });
    if (!report) throw new NotFoundException('Không tìm thấy báo cáo');
    await this.dutyReportRepo.delete(id);
    return { message: 'Đã xóa báo cáo' };
  }

  async approveReport(id: string, approverId: string) {
    const report = await this.dutyReportRepo.findOne({ where: { id } });
    if (!report) throw new NotFoundException('Không tìm thấy báo cáo');
    if (report.status !== DutyReportStatus.SUBMITTED) {
      throw new BadRequestException('Chỉ có thể phê duyệt báo cáo đã nộp');
    }
    report.status = DutyReportStatus.APPROVED;
    report.approvedAt = new Date();
    report.approvedBy = approverId;
    return this.dutyReportRepo.save(report);
  }

  async getSummary(dutyPeriodId: string, user: RequestUser) {
    const period = await this.dutyPeriodRepo.findOne({ where: { id: dutyPeriodId } });
    if (!period) throw new NotFoundException('Không tìm thấy đợt trực');

    if (!this.isAdminUser(user)) {
      const unitId = this.ensureUserUnit(user);
      const report = await this.dutyReportRepo.findOne({
        where: { dutyPeriodId, unitId },
      });
      const submitted = report?.status === DutyReportStatus.SUBMITTED ? 1 : 0;
      const approved = report?.status === DutyReportStatus.APPROVED ? 1 : 0;
      return {
        period,
        totalUnits: 1,
        submitted,
        approved,
        pending: report ? 0 : 1,
        submittedRate: report ? 100 : 0,
      };
    }

    const totalUnits = await this.unitRepo.count();
    const submitted = await this.dutyReportRepo.count({
      where: { dutyPeriodId, status: DutyReportStatus.SUBMITTED },
    });
    const approved = await this.dutyReportRepo.count({
      where: { dutyPeriodId, status: DutyReportStatus.APPROVED },
    });
    return {
      period,
      totalUnits,
      submitted,
      approved,
      pending: totalUnits - submitted - approved,
      submittedRate: totalUnits > 0 ? Math.round(((submitted + approved) / totalUnits) * 100) : 0,
    };
  }

  // ──── DutyAssignment ─────────────────────────────────────────────────────────

  async getSoldiersForUnit(dutyPeriodId: string, unitId: string, user: RequestUser) {
    const period = await this.dutyPeriodRepo.findOne({ where: { id: dutyPeriodId } });
    if (!period) throw new NotFoundException('Không tìm thấy đợt trực');

    if (!this.isAdminUser(user)) {
      const userUnitId = this.ensureUserUnit(user);
      if (unitId !== userUnitId) {
        throw new ForbiddenException('Bạn chỉ được xem quân nhân trong đơn vị của mình');
      }
    }

    const unit = await this.unitRepo.findOne({ where: { id: unitId } });
    if (!unit) throw new NotFoundException('Không tìm thấy đơn vị');

    const soldiers = await this.soldierRepo.find({
      where: { unitId },
      relations: ['rank'],
      order: { fullName: 'ASC' },
    });

    // Fetch existing assignments for this unit+period to enrich response
    const assignments = await this.dutyAssignmentRepo.find({
      where: { dutyPeriodId, unitId },
      select: ['soldierId', 'date'],
    });

    // Count duty days per soldier
    const dutyDaysMap = new Map<string, number>();
    for (const a of assignments) {
      dutyDaysMap.set(a.soldierId, (dutyDaysMap.get(a.soldierId) ?? 0) + 1);
    }

    return soldiers.map((s) => ({
      ...s,
      assignedDutyDays: dutyDaysMap.get(s.id) ?? 0,
    }));
  }

  async getAssignments(dutyPeriodId: string, unitId: string | undefined, user: RequestUser) {
    const period = await this.dutyPeriodRepo.findOne({ where: { id: dutyPeriodId } });
    if (!period) throw new NotFoundException('Không tìm thấy đợt trực');

    let scopedUnitId = unitId;
    if (!this.isAdminUser(user)) {
      const userUnitId = this.ensureUserUnit(user);
      if (scopedUnitId && scopedUnitId !== userUnitId) {
        throw new ForbiddenException('Bạn chỉ được xem lịch trực của đơn vị mình');
      }
      scopedUnitId = userUnitId;
    }

    const where: any = { dutyPeriodId };
    if (scopedUnitId) where.unitId = scopedUnitId;

    const assignments = await this.dutyAssignmentRepo.find({
      where,
      relations: ['soldier', 'soldier.rank', 'unit'],
      order: { date: 'ASC', createdAt: 'ASC' },
    });
    return assignments;
  }

  async createAssignment(dutyPeriodId: string, dto: CreateDutyAssignmentDto, user: RequestUser) {
    const period = await this.dutyPeriodRepo.findOne({ where: { id: dutyPeriodId } });
    if (!period) throw new NotFoundException('Không tìm thấy đợt trực');

    if (this.isAdminUser(user)) {
      throw new ForbiddenException('ADMIN/SUPERADMIN chỉ theo dõi và phê duyệt báo cáo');
    }

    const userUnitId = this.ensureUserUnit(user);
    if (dto.unitId !== userUnitId) {
      throw new ForbiddenException('Bạn chỉ được phân công lịch cho đơn vị của mình');
    }

    const unitReport = await this.dutyReportRepo.findOne({
      where: {
        dutyPeriodId,
        unitId: dto.unitId,
      },
    });
    if (!unitReport || unitReport.status === DutyReportStatus.PENDING) {
      throw new BadRequestException('Đơn vị chưa nộp báo cáo quân số trực');
    }
    if (unitReport.reportedStrength <= 0) {
      throw new BadRequestException('Quân số trực phải lớn hơn 0 trước khi phân công');
    }

    const assignDate = new Date(dto.date);
    const start = new Date(period.startDate);
    const end = new Date(period.endDate);
    if (assignDate < start || assignDate > end) {
      throw new BadRequestException('Ngày trực không nằm trong khoảng thời gian của đợt trực');
    }

    const soldier = await this.soldierRepo.findOne({ where: { id: dto.soldierId } });
    if (!soldier) throw new NotFoundException('Không tìm thấy quân nhân');
    if (soldier.unitId !== dto.unitId) {
      throw new BadRequestException('Quân nhân không thuộc đơn vị này');
    }

    // Check duplicate
    const existing = await this.dutyAssignmentRepo.findOne({
      where: { dutyPeriodId, soldierId: dto.soldierId, date: assignDate as any },
    });
    if (existing) throw new BadRequestException('Quân nhân này đã được phân công trực ngày đó');

    const assignedCountOnDate = await this.dutyAssignmentRepo.count({
      where: {
        dutyPeriodId,
        unitId: dto.unitId,
        date: assignDate as any,
      },
    });
    if (assignedCountOnDate >= unitReport.reportedStrength) {
      throw new BadRequestException(
        `Ngày này đã đủ quân số trực theo báo cáo (${unitReport.reportedStrength} người)`,
      );
    }

    const assignment = this.dutyAssignmentRepo.create({
      dutyPeriodId,
      unitId: dto.unitId,
      soldierId: dto.soldierId,
      date: assignDate,
      notes: dto.notes,
    });
    return this.dutyAssignmentRepo.save(assignment);
  }

  async deleteAssignment(id: string, user: RequestUser) {
    const assignment = await this.dutyAssignmentRepo.findOne({ where: { id } });
    if (!assignment) throw new NotFoundException('Không tìm thấy phân công trực');

    if (this.isAdminUser(user)) {
      throw new ForbiddenException('ADMIN/SUPERADMIN chỉ theo dõi và phê duyệt báo cáo');
    }

    const userUnitId = this.ensureUserUnit(user);
    if (assignment.unitId !== userUnitId) {
      throw new ForbiddenException('Bạn chỉ được xóa phân công của đơn vị mình');
    }

    await this.dutyAssignmentRepo.delete(id);
    return { message: 'Đã xóa phân công trực' };
  }
}
