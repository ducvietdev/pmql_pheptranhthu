import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Request,
  UseGuards,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../../auth/passport/jwt-auth.guard';
import { Roles } from '../../decorator/roles.decorator';
import { DutyPeriodsService } from './duty-periods.service';
import {
  CreateDutyPeriodDto,
  UpdateDutyPeriodDto,
  CreateDutyReportDto,
  UpdateDutyReportDto,
  CreateDutyAssignmentDto,
  CreateUnitDutyScheduleDto,
  UpdateUnitDutyScheduleDto,
  BatchUnitDutyScheduleDto,
  GeneralUnitDutyScheduleDto,
} from './dto/duty-period.dto';

@UseGuards(JwtAuthGuard)
@Controller('duty-periods')
export class DutyPeriodsController {
  constructor(private readonly service: DutyPeriodsService) {}

  // ──── DutyPeriod Endpoints ────────────────────────────────────────────────

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  findAll() {
    return this.service.findAllPeriods();
  }

  @Get(':id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  findOne(@Param('id') id: string) {
    return this.service.findOnePeriod(id);
  }

  @Post()
  @Roles('SUPER_ADMIN', 'ADMIN')
  create(@Body() dto: CreateDutyPeriodDto) {
    return this.service.createPeriod(dto);
  }

  @Put(':id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  update(@Param('id') id: string, @Body() dto: UpdateDutyPeriodDto) {
    return this.service.updatePeriod(id, dto);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  remove(@Param('id') id: string) {
    return this.service.removePeriod(id);
  }

  // ──── DutyReport Endpoints ────────────────────────────────────────────────

  @Get(':id/reports')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  findReports(@Param('id') id: string, @Request() req: any) {
    return this.service.findAllReports(id, req.user);
  }

  @Get(':id/summary')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  getSummary(@Param('id') id: string, @Request() req: any) {
    return this.service.getSummary(id, req.user);
  }

  @Post(':id/reports')
  @Roles('USER')
  upsertReport(@Param('id') periodId: string, @Body() dto: CreateDutyReportDto, @Request() req: any) {
    return this.service.upsertReport({ ...dto, dutyPeriodId: periodId }, req.user);
  }

  @Put('reports/:reportId')
  @Roles('USER')
  updateReport(@Param('reportId') reportId: string, @Body() dto: UpdateDutyReportDto, @Request() req: any) {
    return this.service.updateReport(reportId, dto, req.user);
  }

  @Post('reports/:reportId/approve')
  @Roles('SUPER_ADMIN', 'ADMIN')
  approveReport(@Param('reportId') reportId: string, @Request() req: any) {
    return this.service.approveReport(reportId, req.user?.id);
  }

  @Delete('reports/:reportId')
  @Roles('SUPER_ADMIN', 'ADMIN')
  deleteReport(@Param('reportId') reportId: string) {
    return this.service.deleteReport(reportId);
  }

  @Get('reports/:reportId/export/word')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  async exportReportWord(@Param('reportId') reportId: string, @Res() res: Response) {
    const buffer = await this.service.exportReportWord(reportId);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename=BaoCaoTruc_${reportId}.docx`,
    });
    res.send(buffer);
  }

  @Get('reports/:reportId/export/excel')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  async exportReportExcel(@Param('reportId') reportId: string, @Res() res: Response) {
    const buffer = await this.service.exportReportExcel(reportId);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename=BaoCaoTruc_${reportId}.xlsx`,
    });
    res.send(buffer);
  }

  @Get(':id/assignments/export/word')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  async exportBatchAssignmentsWord(@Param('id') id: string, @Res() res: Response, @Request() req: any) {
    const buffer = await this.service.exportBatchAssignmentsWord(id, req.user);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename=DanhSachTruc_${id}.docx`,
    });
    res.send(buffer);
  }

  // ──── DutyAssignment Endpoints ─────────────────────────────────────────────

  @Get(':id/assignments')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  getAssignments(@Param('id') id: string, @Query('unitId') unitId: string | undefined, @Request() req: any) {
    return this.service.getAssignments(id, unitId, req.user);
  }

  @Get(':id/soldiers')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  getSoldiersForUnit(@Param('id') id: string, @Query('unitId') unitId: string, @Request() req: any) {
    return this.service.getSoldiersForUnit(id, unitId, req.user);
  }

  @Post(':id/assignments')
  @Roles('USER')
  createAssignment(@Param('id') id: string, @Body() dto: CreateDutyAssignmentDto, @Request() req: any) {
    return this.service.createAssignment(id, dto, req.user);
  }

  @Delete('assignments/:assignmentId')
  @Roles('USER')
  deleteAssignment(@Param('assignmentId') assignmentId: string, @Request() req: any) {
    return this.service.deleteAssignment(assignmentId, req.user);
  }

  // ──── UnitDutySchedule Endpoints (ADMIN-level) ──────────────────────────────

  /** Lấy lịch đơn vị trực theo ngày — tất cả roles xem được */
  @Get(':id/unit-schedules')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  getUnitSchedules(@Param('id') id: string, @Request() req: any) {
    return this.service.getUnitDutySchedules(id, req.user);
  }

  @Post(':id/unit-schedules')
  @Roles('SUPER_ADMIN', 'ADMIN')
  createUnitSchedule(
    @Param('id') id: string,
    @Body() dto: CreateUnitDutyScheduleDto,
    @Request() req: any,
  ) {
    return this.service.createUnitDutySchedule(id, dto, req.user);
  }

  /** ADMIN/SUPER_ADMIN tạo lịch đơn vị trực theo lô */
  @Post(':id/unit-schedules/batch')
  @Roles('SUPER_ADMIN', 'ADMIN')
  batchUnitSchedule(
    @Param('id') id: string,
    @Body() dto: BatchUnitDutyScheduleDto,
    @Request() req: any,
  ) {
    return this.service.saveBatchUnitDutySchedules(id, dto, req.user);
  }

  /** ADMIN/SUPER_ADMIN thiết lập % trực chung cho các đơn vị */
  @Post(':id/unit-schedules/general')
  @Roles('SUPER_ADMIN', 'ADMIN')
  generalUnitSchedule(
    @Param('id') id: string,
    @Body() dto: GeneralUnitDutyScheduleDto,
    @Request() req: any,
  ) {
    return this.service.saveGeneralUnitDutySchedules(id, dto, req.user);
  }

  /** ADMIN/SUPER_ADMIN cập nhật lịch đơn vị trực */
  @Put('unit-schedules/:scheduleId')
  @Roles('SUPER_ADMIN', 'ADMIN')
  updateUnitSchedule(
    @Param('scheduleId') scheduleId: string,
    @Body() dto: UpdateUnitDutyScheduleDto,
    @Request() req: any,
  ) {
    return this.service.updateUnitDutySchedule(scheduleId, dto, req.user);
  }

  /** ADMIN/SUPER_ADMIN xóa lịch đơn vị trực */
  @Delete('unit-schedules/:scheduleId')
  @Roles('SUPER_ADMIN', 'ADMIN')
  deleteUnitSchedule(@Param('scheduleId') scheduleId: string, @Request() req: any) {
    return this.service.deleteUnitDutySchedule(scheduleId, req.user);
  }
}
