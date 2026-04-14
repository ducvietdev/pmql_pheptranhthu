import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Request,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags, ApiOperation } from '@nestjs/swagger';
import { UnitsService } from './units.service';
import { CreateUnitDto } from './dto/create-unit.dto';
import { UpdateUnitDto } from './dto/update-unit.dto';
import { JwtAuthGuard } from '../../auth/passport/jwt-auth.guard';
import { Roles } from 'src/decorator/roles.decorator';

@ApiTags('Units')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('units')
export class UnitsController {
  constructor(private readonly unitsService: UnitsService) {}

  @ApiOperation({ summary: 'Lấy danh sách đơn vị (phẳng)' })
  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  findAll(@Request() req: any) {
    return this.unitsService.findAll(req.user);
  }

  @ApiOperation({ summary: 'Lấy cây đơn vị' })
  @Get('tree')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  findTree(@Request() req: any) {
    return this.unitsService.findTree(req.user);
  }

  @ApiOperation({ summary: 'Lấy chi tiết một đơn vị' })
  @Get(':id')
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  findOne(@Param('id') id: string) {
    return this.unitsService.findOne(id);
  }

  @ApiOperation({ summary: 'Tạo đơn vị mới (mã tự động)' })
  @Post()
  @Roles('SUPER_ADMIN', 'ADMIN')
  create(@Body() dto: CreateUnitDto) {
    return this.unitsService.create(dto);
  }

  @ApiOperation({ summary: 'Cập nhật thông tin đơn vị' })
  @Put(':id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  update(@Param('id') id: string, @Body() dto: UpdateUnitDto) {
    return this.unitsService.update(id, dto);
  }

  @ApiOperation({ summary: 'Xóa đơn vị (không có đơn vị con)' })
  @Delete(':id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  remove(@Param('id') id: string) {
    return this.unitsService.remove(id);
  }
}
