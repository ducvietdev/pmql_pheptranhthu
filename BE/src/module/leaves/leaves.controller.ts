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
import { LeavesService } from './leaves.service';
import {
  CreateLeaveRequestDto,
  UpdateLeaveRequestDto,
  ApproveLeaveRequestDto,
  RejectLeaveRequestDto,
  UnitApproveLeaveRequestDto,
  BatchCreateSoldierLeaveRequestDto,
  BatchApproveLeaveRequestDto,
  BatchRejectLeaveRequestDto,
  BatchForwardLeaveRequestDto,
  SignLeaveRequestDto,
} from './dto/leave-request.dto';
import {
  CreateLeaveBalanceDto,
  UpdateLeaveBalanceDto,
} from './dto/leave-balance.dto';
import { JwtAuthGuard } from '../../auth/passport/jwt-auth.guard';
import { Roles } from 'src/decorator/roles.decorator';

@UseGuards(JwtAuthGuard)
@Controller('leaves')
export class LeavesController {
  constructor(private readonly leavesService: LeavesService) {}

  // ─────── Leave Request Endpoints ────────
  @Post('requests/batch-soldier')
  @Roles('USER')
  batchCreateForSoldiers(
    @Body() dto: BatchCreateSoldierLeaveRequestDto,
    @Request() req: any,
  ) {
    return this.leavesService.batchCreateForSoldiers(dto, req.user);
  }

  @Post('requests')
  @Roles('USER')
  createLeaveRequest(
    @Body() createLeaveRequestDto: CreateLeaveRequestDto,
    @Request() req: any,
  ) {
    return this.leavesService.createLeaveRequest(createLeaveRequestDto, req.user);
  }

  @Get('requests')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  findAllLeaveRequests(
    @Query('userId') userId?: string,
    @Query('status') status?: string,
    @Query('soldierId') soldierId?: string,
    @Query('unitId') unitId?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Request() req?: any,
  ) {
    return this.leavesService.findAllLeaveRequests(req?.user, {
      userId,
      status: status as any,
      soldierId,
      unitId,
      fromDate,
      toDate,
    });
  }

  @Get('requests/:id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  findOneLeaveRequest(@Param('id') id: string, @Request() req: any) {
    return this.leavesService.findOneLeaveRequest(id, req.user);
  }

  @Put('requests/:id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  updateLeaveRequest(
    @Param('id') id: string,
    @Body() updateLeaveRequestDto: UpdateLeaveRequestDto,
    @Request() req: any,
  ) {
    return this.leavesService.updateLeaveRequest(id, updateLeaveRequestDto, req.user);
  }

  @Post('requests/:id/unit-approve')
  @Roles('SUPER_ADMIN', 'ADMIN', 'SUB_ADMIN', 'USER')
  unitApproveLeaveRequest(
    @Param('id') id: string,
    @Body() unitApproveLeaveRequestDto: UnitApproveLeaveRequestDto,
    @Request() req: any,
  ) {
    return this.leavesService.unitApproveLeaveRequest(
      id,
      unitApproveLeaveRequestDto,
      req.user,
    );
  }

  @Post('requests/:id/approve')
  @Roles('SUPER_ADMIN', 'ADMIN', 'SUB_ADMIN', 'USER')
  approveLeaveRequest(
    @Param('id') id: string,
    @Body() approveLeaveRequestDto: ApproveLeaveRequestDto,
    @Request() req: any,
  ) {
    return this.leavesService.approveLeaveRequest(id, approveLeaveRequestDto, req.user);
  }

  @Post('requests/:id/reject')
  @Roles('SUPER_ADMIN', 'ADMIN', 'SUB_ADMIN', 'USER')
  rejectLeaveRequest(
    @Param('id') id: string,
    @Body() rejectLeaveRequestDto: RejectLeaveRequestDto,
    @Request() req: any,
  ) {
    return this.leavesService.rejectLeaveRequest(id, rejectLeaveRequestDto, req.user);
  }

  @Post('requests/batch-approve')
  @Roles('SUPER_ADMIN', 'ADMIN', 'SUB_ADMIN', 'USER')
  batchApproveLeaveRequests(
    @Body() dto: BatchApproveLeaveRequestDto,
    @Request() req: any,
  ) {
    return this.leavesService.batchApproveLeaveRequests(dto, req.user);
  }

  @Post('requests/batch-reject')
  @Roles('SUPER_ADMIN', 'ADMIN', 'SUB_ADMIN', 'USER')
  batchRejectLeaveRequests(
    @Body() dto: BatchRejectLeaveRequestDto,
    @Request() req: any,
  ) {
    return this.leavesService.batchRejectLeaveRequests(dto, req.user);
  }

  @Post('requests/batch-forward')
  @Roles('SUPER_ADMIN', 'ADMIN', 'SUB_ADMIN', 'USER')
  batchForwardLeaveRequests(
    @Body() dto: BatchForwardLeaveRequestDto,
    @Request() req: any,
  ) {
    return this.leavesService.batchForwardLeaveRequests(dto, req.user);
  }

  @Post('requests/:id/forward')
  @Roles('SUPER_ADMIN', 'ADMIN', 'SUB_ADMIN', 'USER')
  forwardLeaveRequest(
    @Param('id') id: string,
    @Request() req: any,
  ) {
    return this.leavesService.forwardLeaveRequest(id, req.user);
  }

  @Post('requests/:id/sign')
  @Roles('SUPER_ADMIN', 'ADMIN')
  signLeaveRequest(
    @Param('id') id: string,
    @Body() signLeaveRequestDto: SignLeaveRequestDto,
    @Request() req: any,
  ) {
    return this.leavesService.signLeaveRequest(id, signLeaveRequestDto, req.user);
  }

  @Delete('requests/:id')
  @Roles('USER')
  removeLeaveRequest(@Param('id') id: string, @Request() req: any) {
    return this.leavesService.removeLeaveRequest(id, req.user);
  }

  @Get('requests/:id/export/word')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  async exportLeaveWord(@Param('id') id: string, @Res() res: Response, @Request() req: any) {
    const buffer = await this.leavesService.exportWord(id, req.user);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename=DonXinNghi_${id}.docx`,
    });
    res.send(buffer);
  }

  @Post('requests/batch-export/word')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  async batchExportLeaveWord(@Body('ids') ids: string[], @Res() res: Response, @Request() req: any) {
    const buffer = await this.leavesService.batchExportWord(ids, req.user);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename=DanhSachNghi_${new Date().getTime()}.docx`,
    });
    res.send(buffer);
  }

  @Get('requests/:id/export/excel')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  async exportLeaveExcel(@Param('id') id: string, @Res() res: Response, @Request() req: any) {
    const buffer = await this.leavesService.exportExcel(id, req.user);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename=DonXinNghi_${id}.xlsx`,
    });
    res.send(buffer);
  }

  // ─────── Leave Balance Endpoints ────────
  @Post('balances')
  @Roles('SUPER_ADMIN', 'ADMIN')
  createLeaveBalance(@Body() createLeaveBalanceDto: CreateLeaveBalanceDto) {
    return this.leavesService.createLeaveBalance(createLeaveBalanceDto);
  }

  @Get('balances')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  findAllLeaveBalances(
    @Query('userId') userId?: string,
    @Query('year') year?: string,
  ) {
    return this.leavesService.findAllLeaveBalances({
      userId,
      year: year ? parseInt(year, 10) : undefined,
    });
  }

  @Get('balances/:id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  findOneLeaveBalance(@Param('id') id: string) {
    return this.leavesService.findOneLeaveBalance(id);
  }

  @Put('balances/:id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  updateLeaveBalance(
    @Param('id') id: string,
    @Body() updateLeaveBalanceDto: UpdateLeaveBalanceDto,
  ) {
    return this.leavesService.updateLeaveBalance(id, updateLeaveBalanceDto);
  }

  @Delete('balances/:id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  removeLeaveBalance(@Param('id') id: string) {
    return this.leavesService.removeLeaveBalance(id);
  }

  @Get('balances/user/:userId/remaining')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  getRemainingLeaveDays(
    @Param('userId') userId: string,
    @Query('leaveTypeId') leaveTypeId: string,
    @Query('year') year: string,
  ) {
    return this.leavesService.getRemainingLeaveDays(
      userId,
      leaveTypeId,
      parseInt(year, 10),
    );
  }
}
