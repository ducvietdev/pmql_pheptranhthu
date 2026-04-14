import {
  IsBoolean,
  IsNumber,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateUserDTO {
  @ApiProperty({
    description: 'First name of the user',
    example: 'Đức',
    required: false,
  })
  @IsOptional()
  @IsString()
  firstName?: string;

  @ApiProperty({
    description: 'Last name of the user',
    example: 'Nguyễn Việt',
    required: false,
  })
  @IsOptional()
  @IsString()
  lastName?: string;

  @ApiProperty({
    description: 'Email of the user',
    example: 'vietducqb113@gmail.com',
    required: true,
  })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({
    description: 'Password of the user',
    example: '1',
    required: true,
  })
  @IsNotEmpty()
  @IsString()
  password: string;

  @ApiProperty({
    description: 'Blocked status of the user',
    example: false,
    required: false,
  })
  @IsOptional()
  @IsBoolean()
  blocked?: boolean;

  @ApiProperty({
    description: 'ID đơn vị trực thuộc của người dùng',
    required: false,
    example: 'a3f53b2d-8e21-4dcf-8a9b-6e4964072271',
  })
  @IsOptional()
  @IsUUID()
  unitId?: string;

  @ApiProperty({
    description: 'Số hiệu quân nhân',
    required: false,
    example: 'QN-001',
  })
  @IsOptional()
  @IsString()
  militaryIdNumber?: string;

  @ApiProperty({
    description: 'ID cấp bậc quân nhân',
    required: false,
  })
  @IsOptional()
  @IsUUID()
  rankId?: string;

  @ApiProperty({
    description: 'Nơi thường trú',
    required: false,
    example: 'Hà Nội',
  })
  @IsOptional()
  @IsString()
  residentialAddress?: string;

  @ApiProperty({
    description: 'Khoảng cách đến đơn vị công tác (km)',
    required: false,
    example: 120,
  })
  @IsOptional()
  @IsNumber()
  distanceToUnit?: number;

  @ApiProperty({
    description: 'Số điện thoại',
    required: false,
    example: '0912345678',
  })
  @IsOptional()
  @IsString()
  phoneNumber?: string;
}
