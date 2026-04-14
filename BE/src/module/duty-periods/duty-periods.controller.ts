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
} from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/passport/jwt-auth.guard';
import { Roles } from '../../decorator/roles.decorator';
import { DutyPeriodsService } from './duty-periods.service';
import {
  CreateDutyPeriodDto,
  UpdateDutyPeriodDto,
  CreateDutyReportDto,
  UpdateDutyReportDto,
  CreateDutyAssignmentDto,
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
}
