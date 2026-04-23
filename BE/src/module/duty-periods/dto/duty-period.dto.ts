import {
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

import { DutyPeriodStatus } from '../../../entity/duty-period.entity';
import { DutyReportStatus } from '../../../entity/duty-report.entity';

// ──── DutyPeriod DTOs ────────────────────────────────────────────────────────

export class CreateDutyPeriodDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;

  @IsOptional()
  @IsEnum(DutyPeriodStatus)
  status?: DutyPeriodStatus;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateDutyPeriodDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsEnum(DutyPeriodStatus)
  status?: DutyPeriodStatus;

  @IsOptional()
  @IsString()
  notes?: string;
}

// ──── DutyReport DTOs ────────────────────────────────────────────────────────

export class CreateDutyReportDto {
  @IsUUID()
  dutyPeriodId: string;

  @IsUUID()
  unitId: string;

  @IsNumber()
  @Min(0)
  reportedStrength: number;

  @IsNumber()
  @Min(0)
  totalStrength: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateDutyReportDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  reportedStrength?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  totalStrength?: number;

  @IsOptional()
  @IsEnum(DutyReportStatus)
  status?: DutyReportStatus;

  @IsOptional()
  @IsString()
  notes?: string;
}

// ──── DutyAssignment DTOs ─────────────────────────────────────────────────────

export class CreateDutyAssignmentDto {
  @IsUUID()
  unitId: string;

  @IsUUID()
  soldierId: string;

  @IsDateString()
  date: string; // YYYY-MM-DD

  @IsOptional()
  @IsString()
  notes?: string;
}

export class DeleteDutyAssignmentDto {
  @IsUUID()
  soldierId: string;

  @IsDateString()
  date: string;
}

export class UpdateDutyAssignmentDto {
  @IsOptional()
  @IsUUID()
  unitId?: string;

  @IsOptional()
  @IsUUID()
  soldierId?: string;

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

// ──── UnitDutySchedule DTOs (ADMIN-level) ────────────────────────────────────

/**
 * ADMIN/SUPER_ADMIN tạo lịch phân công đơn vị trực theo ngày.
 * Chỉ định đơn vị nào phải trực vào ngày nào + % quân số yêu cầu.
 */
export class CreateUnitDutyScheduleDto {
  @IsUUID()
  unitId: string;

  @IsDateString()
  date: string; // YYYY-MM-DD

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  dutyPercentage?: number;

  @IsOptional()
  @IsString()
  commanderName?: string;

  @IsOptional()
  @IsUUID()
  commanderId?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateUnitDutyScheduleDto {
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  dutyPercentage?: number;

  @IsOptional()
  @IsString()
  commanderName?: string;

  @IsOptional()
  @IsUUID()
  commanderId?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class BatchUnitDutyScheduleItemDto {
  @IsUUID()
  unitId: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  dutyPercentage?: number;

  @IsOptional()
  @IsString()
  commanderName?: string;

  @IsOptional()
  @IsUUID()
  commanderId?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class BatchUnitDutyScheduleDto {
  @IsDateString()
  date: string; // YYYY-MM-DD

  @IsNotEmpty()
  items: BatchUnitDutyScheduleItemDto[];
}

export class GeneralUnitDutyScheduleItemDto {
  @IsUUID()
  unitId: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  dutyPercentage?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class GeneralUnitDutyScheduleDto {
  @IsNotEmpty()
  items: GeneralUnitDutyScheduleItemDto[];
}

