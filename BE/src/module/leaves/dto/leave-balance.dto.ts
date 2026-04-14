import { IsString, IsOptional, IsNumber, IsInt } from 'class-validator';

export class CreateLeaveBalanceDto {
  @IsString()
  userId: string;

  @IsString()
  leaveTypeId: string;

  @IsInt()
  totalDays: number;

  @IsOptional()
  @IsNumber()
  usedDays?: number;

  @IsInt()
  year: number;

  @IsOptional()
  @IsString()
  notes?: string;
}

export class UpdateLeaveBalanceDto {
  @IsOptional()
  @IsInt()
  totalDays?: number;

  @IsOptional()
  @IsNumber()
  usedDays?: number;

  @IsOptional()
  @IsString()
  notes?: string;
}
