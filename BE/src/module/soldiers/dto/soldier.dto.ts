import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class CreateSoldierDto {
  @IsString()
  @IsNotEmpty()
  fullName: string;

  @IsUUID()
  unitId: string;

  @IsOptional()
  @IsUUID()
  rankId?: string;

  @IsOptional()
  @IsString()
  militaryIdNumber?: string;

  @IsOptional()
  @IsString()
  residentialAddress?: string;

  @IsOptional()
  @IsNumber()
  distanceToUnit?: number;

  @IsOptional()
  @IsDateString()
  enlistmentDate?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(80)
  yearsOfService?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  totalLeaveDays?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  usedLeaveDays?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateSoldierDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  fullName?: string;

  @IsOptional()
  @IsUUID()
  unitId?: string;

  @IsOptional()
  @IsUUID()
  rankId?: string;

  @IsOptional()
  @IsString()
  militaryIdNumber?: string;

  @IsOptional()
  @IsString()
  residentialAddress?: string;

  @IsOptional()
  @IsNumber()
  distanceToUnit?: number;

  @IsOptional()
  @IsDateString()
  enlistmentDate?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(80)
  yearsOfService?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  totalLeaveDays?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  usedLeaveDays?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class SoldierListQueryDto {
  @IsOptional()
  page?: string;

  @IsOptional()
  pageSize?: string;

  @IsOptional()
  @IsUUID()
  unitId?: string;
}
