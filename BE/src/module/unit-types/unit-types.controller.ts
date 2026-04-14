import { Controller, Get, Post, Body, Param, Put, Delete } from '@nestjs/common';
import { UnitTypesService } from './unit-types.service';
import { CreateUnitTypeDto, UpdateUnitTypeDto } from './dto/unit-type.dto';

@Controller('unit-types')
export class UnitTypesController {
  constructor(private readonly unitTypesService: UnitTypesService) {}

  @Post()
  create(@Body() createUnitTypeDto: CreateUnitTypeDto) {
    return this.unitTypesService.create(createUnitTypeDto);
  }

  @Get()
  findAll() {
    return this.unitTypesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.unitTypesService.findOne(id);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() updateUnitTypeDto: UpdateUnitTypeDto) {
    return this.unitTypesService.update(id, updateUnitTypeDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.unitTypesService.remove(id);
  }
}
