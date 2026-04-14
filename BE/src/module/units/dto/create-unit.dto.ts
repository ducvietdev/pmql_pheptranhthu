import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsNotEmpty, IsUUID } from 'class-validator';

export class CreateUnitDto {
  @ApiProperty({ description: 'Tên đơn vị' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ description: 'ID đơn vị cha (để trống nếu là đơn vị gốc)' })
  @IsString()
  @IsOptional()
  parentId?: string;

  @ApiPropertyOptional({ description: 'Chỉ huy đơn vị' })
  @IsString()
  @IsOptional()
  commander?: string;

  @ApiPropertyOptional({ description: 'ID loại đơn vị' })
  @IsUUID()
  @IsOptional()
  unitTypeId?: string;

  @ApiPropertyOptional({ description: 'Ghi chú' })
  @IsString()
  @IsOptional()
  notes?: string;
}
