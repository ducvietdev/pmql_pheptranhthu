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
} from '@nestjs/common';
import { Roles } from 'src/decorator/roles.decorator';
import { CreateSoldierDto, SoldierListQueryDto, UpdateSoldierDto } from './dto/soldier.dto';
import { SoldiersService } from './soldiers.service';

@Controller('soldiers')
export class SoldiersController {
  constructor(private readonly soldiersService: SoldiersService) {}

  @Post()
  @Roles('SUPER_ADMIN', 'ADMIN')
  create(@Body() dto: CreateSoldierDto) {
    return this.soldiersService.create(dto);
  }

  @Get()
  @Roles('SUPER_ADMIN', 'ADMIN', 'USER')
  list(@Query() query: SoldierListQueryDto, @Request() req: any) {
    const page = Number(query.page ?? 1);
    const pageSize = Number(query.pageSize ?? 10);
    return this.soldiersService.list(page, pageSize, query.unitId, req.user);
  }

  @Put(':id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  update(@Param('id') id: string, @Body() dto: UpdateSoldierDto) {
    return this.soldiersService.update(id, dto);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN', 'ADMIN')
  remove(@Param('id') id: string) {
    return this.soldiersService.remove(id);
  }
}
