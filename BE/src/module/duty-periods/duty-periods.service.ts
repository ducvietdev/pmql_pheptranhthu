import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { DutyPeriod, DutyPeriodStatus } from '../../entity/duty-period.entity';
import { DutyReport, DutyReportStatus } from '../../entity/duty-report.entity';
import { DutyAssignment } from '../../entity/duty-assignment.entity';
import { UnitDutySchedule } from '../../entity/unit-duty-schedule.entity';
import { Unit } from '../../entity/unit.entity';
import { Soldier } from '../../entity/soldier.entity';
import { User } from '../../entity/user.entity';
import {
  CreateDutyPeriodDto,
  UpdateDutyPeriodDto,
  CreateDutyReportDto,
  UpdateDutyReportDto,
  CreateDutyAssignmentDto,
  UpdateDutyAssignmentDto,
  CreateUnitDutyScheduleDto,
  UpdateUnitDutyScheduleDto,
  BatchUnitDutyScheduleDto,
  GeneralUnitDutyScheduleDto,
} from './dto/duty-period.dto';
import * as ExcelJS from 'exceljs';
import { Document, Paragraph, TextRun, Packer, AlignmentType } from 'docx';
import { UnitsService } from '../units/units.service';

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
    @InjectRepository(UnitDutySchedule)
    private readonly unitDutyScheduleRepo: Repository<UnitDutySchedule>,
    @InjectRepository(Unit)
    private readonly unitRepo: Repository<Unit>,
    @InjectRepository(Soldier)
    private readonly soldierRepo: Repository<Soldier>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly unitsService: UnitsService,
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
      where: scopedUnitId ? { id: scopedUnitId } : { level: 2 },
      order: { code: 'ASC' },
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
        currentApprovingUnitId: dto.unitId,
        approvalHistory: [],
      });
    } else {
      report = this.dutyReportRepo.create({
        ...dto,
        dutyPercentage,
        status: DutyReportStatus.SUBMITTED,
        submittedAt: new Date(),
        currentApprovingUnitId: dto.unitId,
        approvalHistory: [],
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
      currentApprovingUnitId: report.unitId,
      approvalHistory: [],
    });
    return this.dutyReportRepo.save(report);
  }

  async deleteReport(id: string) {
    const report = await this.dutyReportRepo.findOne({ where: { id } });
    if (!report) throw new NotFoundException('Không tìm thấy báo cáo');
    await this.dutyReportRepo.delete(id);
    return { message: 'Đã xóa báo cáo' };
  }

  async approveReport(id: string, approverId: string, notes?: string) {
    const report = await this.dutyReportRepo.findOne({ where: { id } });
    if (!report) throw new NotFoundException('Không tìm thấy báo cáo');
    if (report.status === DutyReportStatus.APPROVED) {
      throw new BadRequestException('Báo cáo đã hoàn tất phê duyệt');
    }
    
    const currentUnitId = report.currentApprovingUnitId;
    if (!currentUnitId) {
      throw new BadRequestException('Báo cáo đã thoả mãn điều kiện duyệt');
    }

    // Kiểm tra quyền: người duyệt phải thuộc đơn vị đang được yêu cầu duyệt
    const approver = await this.userRepo.findOne({ where: { id: approverId }, relations: ['userRoles', 'userRoles.role'] });
    const roles = approver?.userRoles?.map(ur => ur.role?.name).filter(n => !!n) || [];
    const isSuperAdmin = roles.includes('SUPER_ADMIN');
    if (!isSuperAdmin && approver?.unitId !== currentUnitId) {
        throw new ForbiddenException('Bạn không thuộc đơn vị đang có thẩm quyền duyệt báo cáo này.');
    }

    const currentUnit = await this.unitRepo.findOne({ where: { id: currentUnitId } });
    const history = report.approvalHistory || [];
    history.push({
      unitId: currentUnitId,
      unitName: currentUnit?.name || '',
      approvedBy: approverId,
      approvedAt: new Date().toISOString(),
      notes: notes || '',
      action: 'APPROVED'
    });

    let nextStatus = DutyReportStatus.SUBMITTED;
    let nextApprovingUnitId = currentUnit?.parentId || null;

    if (!nextApprovingUnitId) {
      nextStatus = DutyReportStatus.APPROVED;
      report.approvedAt = new Date();
      report.approvedBy = approverId;
    }

    report.status = nextStatus;
    report.currentApprovingUnitId = nextApprovingUnitId;
    report.approvalHistory = history;

    return this.dutyReportRepo.save(report);
  }

  async findOneReport(id: string) {
    return this.dutyReportRepo.findOne({
      where: { id },
      relations: ['unit', 'unit.unitType', 'dutyPeriod'],
    });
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

    const totalUnits = await this.unitRepo.count({ where: { level: 2 } });
    const submitted = await this.dutyReportRepo.createQueryBuilder('report')
      .innerJoin('report.unit', 'unit')
      .where('report.dutyPeriodId = :dutyPeriodId', { dutyPeriodId })
      .andWhere('unit.level = 2')
      .andWhere('report.status = :status', { status: DutyReportStatus.SUBMITTED })
      .getCount();
    
    const approved = await this.dutyReportRepo.createQueryBuilder('report')
      .innerJoin('report.unit', 'unit')
      .where('report.dutyPeriodId = :dutyPeriodId', { dutyPeriodId })
      .andWhere('unit.level = 2')
      .andWhere('report.status = :status', { status: DutyReportStatus.APPROVED })
      .getCount();

    return {
      period,
      totalUnits,
      submitted,
      approved,
      pending: totalUnits - submitted - approved,
      submittedRate: totalUnits > 0 ? Math.round(((submitted + approved) / totalUnits) * 100) : 0,
    };
  }

  // ─────── Export Duty Report ────────────────────────────────────────────────
  async exportReportWord(id: string) {
    const report = await this.dutyReportRepo.findOne({
      where: { id },
      relations: ['unit', 'dutyPeriod'],
    });
    if (!report) throw new NotFoundException('Không tìm thấy báo cáo');

    const doc = new Document({
      sections: [{
        properties: {},
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'BÁO CÁO QUÂN SỐ TRỰC', bold: true, size: 32 })],
          }),
          new Paragraph({ text: '' }),
          new Paragraph({ text: `Đơn vị: ${report.unit?.name || ''}` }),
          new Paragraph({ text: `Đợt trực: ${report.dutyPeriod?.name || ''}` }),
          new Paragraph({ text: `Quân số trực: ${report.reportedStrength}/${report.totalStrength} (${report.dutyPercentage}%)` }),
          new Paragraph({ text: `Trạng thái: ${report.status}` }),
          new Paragraph({ text: `Ghi chú: ${report.notes || ''}` }),
        ],
      }],
    });
    return await Packer.toBuffer(doc);
  }

  async exportReportExcel(id: string) {
    const report = await this.dutyReportRepo.findOne({
      where: { id },
      relations: ['unit', 'dutyPeriod'],
    });
    if (!report) throw new NotFoundException('Không tìm thấy báo cáo');

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Bao Cao Truc');
    
    sheet.columns = [
      { header: 'Trường', key: 'field', width: 30 },
      { header: 'Giá trị', key: 'value', width: 50 },
    ];
    
    sheet.addRow({ field: 'Đơn vị', value: report.unit?.name || '' });
    sheet.addRow({ field: 'Đợt trực', value: report.dutyPeriod?.name || '' });
    sheet.addRow({ field: 'Quân số trực', value: `${report.reportedStrength}/${report.totalStrength}` });
    sheet.addRow({ field: 'Tỷ lệ', value: `${report.dutyPercentage}%` });
    sheet.addRow({ field: 'Trạng thái', value: report.status });
    
    const uint8Array = await workbook.xlsx.writeBuffer();
    return Buffer.from(uint8Array);
  }

  async exportBatchAssignmentsWord(dutyPeriodId: string, user: RequestUser): Promise<Buffer> {
    const period = await this.dutyPeriodRepo.findOne({ where: { id: dutyPeriodId } });
    if (!period) throw new NotFoundException('Không tìm thấy đợt trực');

    const assignments = await this.getAssignments(dutyPeriodId, undefined, user);
    
    const { Table, TableRow, TableCell, WidthType } = require('docx');
    
    const rows = [
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'STT', bold: true })], alignment: AlignmentType.CENTER })], width: { size: 5, type: WidthType.PERCENTAGE } }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Ngày trực', bold: true })], alignment: AlignmentType.CENTER })], width: { size: 15, type: WidthType.PERCENTAGE } }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Họ và tên', bold: true })], alignment: AlignmentType.CENTER })], width: { size: 25, type: WidthType.PERCENTAGE } }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Cấp bậc', bold: true })], alignment: AlignmentType.CENTER })], width: { size: 10, type: WidthType.PERCENTAGE } }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Đơn vị', bold: true })], alignment: AlignmentType.CENTER })], width: { size: 15, type: WidthType.PERCENTAGE } }),
          new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: 'Ghi chú', bold: true })], alignment: AlignmentType.CENTER })], width: { size: 30, type: WidthType.PERCENTAGE } }),
        ],
      }),
    ];

    assignments.forEach((as, index) => {
      rows.push(new TableRow({
        children: [
          new TableCell({ children: [new Paragraph({ text: (index + 1).toString(), alignment: AlignmentType.CENTER })] }),
          new TableCell({ children: [new Paragraph({ text: require('dayjs')(as.date).format('DD/MM/YYYY'), alignment: AlignmentType.CENTER })] }),
          new TableCell({ children: [new Paragraph({ text: as.soldier?.fullName || '' })] }),
          new TableCell({ children: [new Paragraph({ text: as.soldier?.rank?.name || '', alignment: AlignmentType.CENTER })] }),
          new TableCell({ children: [new Paragraph({ text: as.unit?.name || '', alignment: AlignmentType.CENTER })] }),
          new TableCell({ children: [new Paragraph({ text: as.notes || '' })] }),
        ],
      }));
    });

    const doc = new Document({
      sections: [{
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: 'DANH SÁCH PHÂN CÔNG LỊCH TRỰC', bold: true, size: 28 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: `Đợt: ${period.name}`, bold: true, size: 24 })],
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

    const unitIds = await this.unitsService.getAccessibleUnitIds(unitId);

    const soldiers = await this.soldierRepo.createQueryBuilder('soldier')
      .leftJoinAndSelect('soldier.rank', 'rank')
      .where('soldier.unitId IN (:...unitIds)', { unitIds })
      .orderBy('soldier.fullName', 'ASC')
      .getMany();

    // Fetch existing assignments for these unitIds+period to enrich response
    const assignments = await this.dutyAssignmentRepo.createQueryBuilder('assignment')
      .where('assignment.dutyPeriodId = :dutyPeriodId', { dutyPeriodId })
      .andWhere('assignment.unitId IN (:...unitIds)', { unitIds })
      .select(['assignment.soldierId', 'assignment.date'])
      .getMany();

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

    const assignDate = new Date(dto.date);
    const unit = await this.unitRepo.findOne({ where: { id: dto.unitId } });
    const parentId = unit?.parentId;

    const dateStr = dto.date; // Đã là định dạng YYYY-MM-DD từ frontend

    // Tìm lịch trực: Ưu tiên đơn vị hiện tại, sau đó đến đơn vị cha
    const schedules = await this.unitDutyScheduleRepo.find({
      where: [
        { dutyPeriodId, unitId: dto.unitId },
        ...(parentId ? [{ dutyPeriodId, unitId: parentId }] : [])
      ],
    });

    const unitSchedule = schedules.find(s => {
      if (s.unitId !== dto.unitId) return false;
      if (!s.date) return false;
      const sDateStr = s.date instanceof Date ? s.date.toISOString().split('T')[0] : String(s.date);
      return sDateStr === dateStr;
    })
      || schedules.find(s => s.unitId === dto.unitId && !s.date)
      || (parentId && schedules.find(s => {
          if (s.unitId !== parentId) return false;
          if (!s.date) return false;
          const sDateStr = s.date instanceof Date ? s.date.toISOString().split('T')[0] : String(s.date);
          return sDateStr === dateStr;
        }))
      || (parentId && schedules.find(s => s.unitId === parentId && !s.date));

    if (!unitSchedule) {
      throw new BadRequestException('ADMIN chưa phân công định mức trực cho đơn vị/ngày này. Vui lòng liên hệ cấp trên.');
    }

    if (unitSchedule.dutyPercentage != null && unitSchedule.dutyPercentage <= 0) {
      throw new BadRequestException('Định mức trực đang để 0%. Không thể phân công quân nhân.');
    }


    const start = new Date(period.startDate);
    const end = new Date(period.endDate);
    if (assignDate < start || assignDate > end) {
      throw new BadRequestException('Ngày trực không nằm trong khoảng thời gian của đợt trực');
    }

    const soldier = await this.soldierRepo.findOne({ where: { id: dto.soldierId } });
    if (!soldier) throw new NotFoundException('Không tìm thấy quân nhân');
    const unitIds = await this.unitsService.getAccessibleUnitIds(dto.unitId);
    if (!unitIds.includes(soldier.unitId)) {
      throw new BadRequestException('Quân nhân không thuộc đơn vị này (hoặc đơn vị cấp dưới)');
    }

    // Check duplicate
    const existing = await this.dutyAssignmentRepo.findOne({
      where: { dutyPeriodId, soldierId: dto.soldierId, date: dto.date as any },
    });
    if (existing) throw new BadRequestException('Quân nhân này đã được phân công trực ngày đó');

    const assignedCountOnDate = await this.dutyAssignmentRepo.count({
      where: {
        dutyPeriodId,
        unitId: dto.unitId,
        date: dto.date as any,
      },
    });

    const unitReport = await this.dutyReportRepo.findOne({
      where: { dutyPeriodId, unitId: dto.unitId },
    });
    if (unitReport && unitReport.reportedStrength > 0 && assignedCountOnDate >= unitReport.reportedStrength) {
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

  // ──── UnitDutySchedule (ADMIN-level) ────────────────────────────────────────

  /**
   * Lấy lịch phân công đơn vị theo ngày trong đợt trực.
   * Admin xem toàn bộ, USER chỉ xem lịch của đơn vị mình.
   */
  async getUnitDutySchedules(dutyPeriodId: string, user: RequestUser) {
    const period = await this.dutyPeriodRepo.findOne({ where: { id: dutyPeriodId } });
    if (!period) throw new NotFoundException('Không tìm thấy đợt trực');

    const where: any = { dutyPeriodId };
    if (!this.isAdminUser(user)) {
      const userUnitId = this.ensureUserUnit(user);
      const userUnit = await this.unitRepo.findOne({ where: { id: userUnitId } });
      const parentId = userUnit?.parentId;

      return this.unitDutyScheduleRepo.find({
        where: [
          { dutyPeriodId, unitId: userUnitId },
          ...(parentId ? [{ dutyPeriodId, unitId: parentId }] : [])
        ],
        relations: ['unit', 'unit.unitType', 'commander', 'commander.rank'],
        order: { date: 'ASC', createdAt: 'ASC' },
      });
    }

    return this.unitDutyScheduleRepo.find({
      where,
      relations: ['unit', 'unit.unitType', 'commander', 'commander.rank'],
      order: { date: 'ASC', createdAt: 'ASC' },
    });
  }

  /**
   * ADMIN/SUPER_ADMIN tạo lịch phân công: đơn vị nào trực ngày nào.
   */
  async createUnitDutySchedule(dutyPeriodId: string, dto: CreateUnitDutyScheduleDto, user: RequestUser) {
    const isAdmin = this.isAdminUser(user);
    const userUnitId = isAdmin ? undefined : this.ensureUserUnit(user);

    if (!isAdmin && dto.unitId !== userUnitId) {
      throw new ForbiddenException('Bạn chỉ được phân công cho đơn vị của mình');
    }
    if (!isAdmin && dto.dutyPercentage !== undefined) {
      throw new ForbiddenException('Chỉ ADMIN mới được quy định % trực');
    }

    const period = await this.dutyPeriodRepo.findOne({ where: { id: dutyPeriodId } });
    if (!period) throw new NotFoundException('Không tìm thấy đợt trực');

    const unit = await this.unitRepo.findOne({ where: { id: dto.unitId } });
    if (!unit) throw new NotFoundException('Không tìm thấy đơn vị');

    const assignDate = new Date(dto.date);
    const start = new Date(period.startDate);
    const end = new Date(period.endDate);
    if (assignDate < start || assignDate > end) {
      throw new BadRequestException('Ngày trực không nằm trong khoảng thời gian của đợt trực');
    }

    // Kiểm tra đơn vị đã được phân công ngày đó chưa
    const existing = await this.unitDutyScheduleRepo.findOne({
      where: { dutyPeriodId, unitId: dto.unitId, date: assignDate as any },
    });
    if (existing) {
      throw new BadRequestException('Đơn vị này đã được phân công trực ngày đó rồi');
    }

    const schedule = this.unitDutyScheduleRepo.create({
      dutyPeriodId,
      unitId: dto.unitId,
      date: assignDate,
      dutyPercentage: dto.dutyPercentage ?? null,
      commanderName: dto.commanderName ?? null,
      commanderId: dto.commanderId ?? null,
      notes: dto.notes ?? null,
    });
    return this.unitDutyScheduleRepo.save(schedule);
  }

  /**
   * ADMIN/SUPER_ADMIN cập nhật lịch đơn vị trực (% quân số, người chỉ huy, ghi chú).
   */
  async updateUnitDutySchedule(id: string, dto: UpdateUnitDutyScheduleDto, user: RequestUser) {
    const schedule = await this.unitDutyScheduleRepo.findOne({ where: { id } });
    if (!schedule) throw new NotFoundException('Không tìm thấy lịch phân công đơn vị');

    const isAdmin = this.isAdminUser(user);
    const userUnitId = isAdmin ? undefined : this.ensureUserUnit(user);

    if (!isAdmin && schedule.unitId !== userUnitId) {
      throw new ForbiddenException('Bạn chỉ được chỉnh sửa lịch của đơn vị mình');
    }
    if (!isAdmin && dto.dutyPercentage !== undefined) {
      throw new ForbiddenException('Chỉ ADMIN mới được thay đổi % trực');
    }

    Object.assign(schedule, {
      ...(dto.dutyPercentage !== undefined && { dutyPercentage: dto.dutyPercentage }),
      ...(dto.commanderName !== undefined && { commanderName: dto.commanderName }),
      ...(dto.commanderId !== undefined && { commanderId: dto.commanderId }),
      ...(dto.notes !== undefined && { notes: dto.notes }),
    });
    return this.unitDutyScheduleRepo.save(schedule);
  }

  /**
   * ADMIN/SUPER_ADMIN xóa lịch phân công đơn vị.
   */
  async deleteUnitDutySchedule(id: string, user: RequestUser) {
    if (!this.isAdminUser(user)) {
      throw new ForbiddenException('Chỉ ADMIN/SUPER_ADMIN mới được xóa lịch trực đơn vị');
    }

    const schedule = await this.unitDutyScheduleRepo.findOne({ where: { id } });
    if (!schedule) throw new NotFoundException('Không tìm thấy lịch phân công đơn vị');

    await this.unitDutyScheduleRepo.delete(id);
    return { message: 'Đã xóa lịch phân công đơn vị' };
  }

  async saveBatchUnitDutySchedules(
    dutyPeriodId: string,
    dto: BatchUnitDutyScheduleDto,
    user: RequestUser,
  ) {
    if (!this.isAdminUser(user)) {
      throw new ForbiddenException('Chỉ ADMIN/SUPER_ADMIN mới được phân công lịch trực cho đơn vị');
    }

    const period = await this.dutyPeriodRepo.findOne({ where: { id: dutyPeriodId } });
    if (!period) throw new NotFoundException('Không tìm thấy đợt trực');

    const assignDate = new Date(dto.date);
    const start = new Date(period.startDate);
    const end = new Date(period.endDate);
    if (assignDate < start || assignDate > end) {
      throw new BadRequestException('Ngày trực không nằm trong khoảng thời gian của đợt trực');
    }

    // Get existing schedules for this date
    const existingSchedules = await this.unitDutyScheduleRepo.find({
      where: { dutyPeriodId, date: assignDate as any },
    });
    const existingMap = new Map(existingSchedules.map((s) => [s.unitId, s]));

    const results: UnitDutySchedule[] = [];
    for (const item of dto.items) {
      const hasWork =
        (item.dutyPercentage !== undefined && item.dutyPercentage !== null && item.dutyPercentage > 0) ||
        (item.commanderName && item.commanderName.trim() !== '') ||
        (item.commanderId !== undefined && item.commanderId !== null) ||
        (item.notes && item.notes.trim() !== '');

      const existing = existingMap.get(item.unitId);

      if (hasWork) {
        if (existing) {
          // Update
          Object.assign(existing, {
            dutyPercentage: item.dutyPercentage ?? null,
            commanderName: item.commanderName ?? null,
            commanderId: item.commanderId ?? null,
            notes: item.notes ?? null,
          });
          results.push(await this.unitDutyScheduleRepo.save(existing));
        } else {
          // Create
          const schedule = this.unitDutyScheduleRepo.create({
            dutyPeriodId,
            unitId: item.unitId,
            date: assignDate,
            dutyPercentage: item.dutyPercentage ?? null,
            commanderName: item.commanderName ?? null,
            commanderId: item.commanderId ?? null,
            notes: item.notes ?? null,
          });
          results.push(await this.unitDutyScheduleRepo.save(schedule));
        }
      } else {
        // If no work and exists, delete it
        if (existing) {
          await this.unitDutyScheduleRepo.delete(existing.id);
        }
      }
    }

    return { message: 'Đã cập nhật lịch trực đơn vị theo lô', count: results.length };
  }

  async saveGeneralUnitDutySchedules(
    dutyPeriodId: string,
    dto: GeneralUnitDutyScheduleDto,
    user: RequestUser,
  ) {
    if (!this.isAdminUser(user)) {
      throw new ForbiddenException('Chỉ ADMIN/SUPER_ADMIN mới được phân công lịch trực cho đơn vị');
    }

    const period = await this.dutyPeriodRepo.findOne({ where: { id: dutyPeriodId } });
    if (!period) throw new NotFoundException('Không tìm thấy đợt trực');

    // Get existing general schedules (date is null)
    const existingSchedules = await this.unitDutyScheduleRepo.find({
      where: { dutyPeriodId, date: null as any },
    });
    const existingMap = new Map(existingSchedules.map((s) => [s.unitId, s]));

    const results: UnitDutySchedule[] = [];
    for (const item of dto.items) {
      const hasValue = item.dutyPercentage !== undefined && item.dutyPercentage !== null;
      const existing = existingMap.get(item.unitId);

      if (hasValue) {
        if (existing) {
          existing.dutyPercentage = item.dutyPercentage ?? null;
          existing.notes = item.notes ?? null;
          results.push(await this.unitDutyScheduleRepo.save(existing));
        } else {
          const schedule = this.unitDutyScheduleRepo.create({
            dutyPeriodId,
            unitId: item.unitId,
            date: null,
            dutyPercentage: item.dutyPercentage ?? null,
            notes: item.notes ?? null,
          });
          results.push(await this.unitDutyScheduleRepo.save(schedule));
        }
      } else if (existing) {
        await this.unitDutyScheduleRepo.delete(existing.id);
      }
    }

    return { message: 'Đã cập nhật % trực chung cho các đơn vị', count: results.length };
  }
}
