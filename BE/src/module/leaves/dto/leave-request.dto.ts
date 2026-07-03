import {
  IsString,
  IsOptional,
  IsNumber,
  IsEnum,
  IsDateString,
  IsArray,
} from 'class-validator';
import { LeaveRequestStatus } from '../../../entity/leave-request.entity';

export class CreateLeaveRequestDto {
  @IsOptional()
  @IsString()
  userId?: string;

  @IsOptional()
  @IsString()
  soldierId?: string;

  @IsString()
  leaveTypeId: string;

  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;

  @IsNumber()
  leaveDays: number;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsNumber()
  weekNumber?: number;

  @IsOptional()
  @IsNumber()
  utilizationPercentage?: number;
}

export class UpdateLeaveRequestDto {
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsNumber()
  leaveDays?: number;

  @IsOptional()
  @IsEnum(LeaveRequestStatus)
  status?: LeaveRequestStatus;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsString()
  approvedBy?: string;

  @IsOptional()
  @IsDateString()
  approvedDate?: string;

  @IsOptional()
  @IsString()
  approvalNotes?: string;

  @IsOptional()
  @IsNumber()
  weekNumber?: number;

  @IsOptional()
  @IsNumber()
  utilizationPercentage?: number;
}

export class ApproveLeaveRequestDto {
  @IsOptional()
  @IsString()
  approvedBy?: string;

  @IsOptional()
  @IsString()
  approvalNotes?: string;
}


export class BatchApproveLeaveRequestDto {
  @IsArray()
  @IsString({ each: true })
  ids: string[];

  @IsOptional()
  @IsString()
  approvedBy?: string;

  @IsOptional()
  @IsString()
  approvalNotes?: string;
}

export class BatchForwardLeaveRequestDto {
  @IsArray()
  @IsString({ each: true })
  ids: string[];
}


export class BatchRejectLeaveRequestDto {
  @IsArray()
  @IsString({ each: true })
  ids: string[];

  @IsOptional()
  @IsString()
  approvedBy?: string;

  @IsOptional()
  @IsString()
  approvalNotes?: string;
}

export class RejectLeaveRequestDto {
  @IsOptional()
  @IsString()
  approvedBy?: string;

  @IsOptional()
  @IsString()
  approvalNotes?: string;
}

export class UnitApproveLeaveRequestDto {
  @IsOptional()
  @IsString()
  approvedBy?: string;

  @IsOptional()
  @IsString()
  approvalNotes?: string;
}

export class SignLeaveRequestDto {
  @IsOptional()
  @IsString()
  signedBy?: string;
}

import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';

export class SoldierLeaveRequestItemDto {
  @IsString() soldierId: string;
  @IsOptional() @IsDateString() startDate?: string;
  @IsOptional() @IsDateString() endDate?: string;
  @IsOptional() @IsNumber() leaveDays?: number;
  @IsOptional() @IsString() reason?: string;
  @IsOptional() @IsString() notes?: string;
  @IsOptional() @IsNumber() weekNumber?: number;
  @IsOptional() @IsNumber() utilizationPercentage?: number;
}

export class BatchCreateSoldierLeaveRequestDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  soldierIds?: string[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SoldierLeaveRequestItemDto)
  requests?: SoldierLeaveRequestItemDto[];

  @IsString()
  leaveTypeId: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsNumber()
  leaveDays?: number;

  @IsOptional()
  @IsString()
  reason?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  @IsOptional()
  @IsNumber()
  weekNumber?: number;

  @IsOptional()
  @IsNumber()
  utilizationPercentage?: number;
}
