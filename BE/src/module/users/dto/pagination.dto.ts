import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsNumberString, IsEnum } from 'class-validator';
import { Role } from '../../../module/roles/roles.enum';

export class GetAllUsersDto {
  @ApiPropertyOptional({ type: String })
  @IsOptional()
  @IsNumberString()
  page?: string;

  @ApiPropertyOptional({ type: String })
  @IsOptional()
  @IsNumberString()
  pageSize?: string;

  @ApiPropertyOptional({ type: String, enum: ['asc', 'desc'] })
  @IsOptional()
  orderBy?: string;

  @ApiPropertyOptional({ type: String, enum: Role })
  @IsOptional()
  role?: Role;

  @ApiPropertyOptional({ enum: ['ALL', 'ACCOUNT', 'SOLDIER'] })
  @IsOptional()
  @IsEnum(['ALL', 'ACCOUNT', 'SOLDIER'])
  scope?: 'ALL' | 'ACCOUNT' | 'SOLDIER';
}
