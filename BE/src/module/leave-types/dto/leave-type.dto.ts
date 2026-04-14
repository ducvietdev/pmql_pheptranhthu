import {
  IsString,
  IsOptional,
  IsNumber,
  IsEnum,
  IsBoolean,
  IsArray,
} from 'class-validator';
import { LeaveTypeEnum, LeaveRequestMode } from '../../../entity/leave-type.entity';

export class LeaveTypeQuotaConfigDto {
  @IsString()
  unitTypeCode: string;

  @IsNumber()
  percentage: number;
}

export class CreateLeaveTypeDto {
  @IsEnum(LeaveTypeEnum)
  code: LeaveTypeEnum;

  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(LeaveRequestMode)
  requestMode?: LeaveRequestMode;

  @IsOptional()
  @IsNumber()
  defaultDays?: number;

  @IsOptional()
  @IsBoolean()
  fixedAnnualQuota?: boolean;

  @IsOptional()
  @IsBoolean()
  requiresWeekNumber?: boolean;

  @IsOptional()
  @IsString()
  scheduleDescription?: string;

  @IsOptional()
  @IsArray()
  unitTypeQuotaConfig?: LeaveTypeQuotaConfigDto[];

  @IsOptional()
  @IsNumber()
  orderIndex?: number;
}

export class UpdateLeaveTypeDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(LeaveRequestMode)
  requestMode?: LeaveRequestMode;

  @IsOptional()
  @IsNumber()
  defaultDays?: number;

  @IsOptional()
  @IsBoolean()
  fixedAnnualQuota?: boolean;

  @IsOptional()
  @IsBoolean()
  requiresWeekNumber?: boolean;

  @IsOptional()
  @IsString()
  scheduleDescription?: string;

  @IsOptional()
  @IsArray()
  unitTypeQuotaConfig?: LeaveTypeQuotaConfigDto[];

  @IsOptional()
  @IsNumber()
  orderIndex?: number;
}
