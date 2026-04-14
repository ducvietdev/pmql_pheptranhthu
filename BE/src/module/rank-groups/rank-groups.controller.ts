import { Controller, Get, Post, Body, Param, Put, Delete } from '@nestjs/common';
import { RankGroupsService } from './rank-groups.service';
import { CreateRankGroupDto, UpdateRankGroupDto } from './dto/rank-group.dto';

@Controller('rank-groups')
export class RankGroupsController {
  constructor(private readonly rankGroupsService: RankGroupsService) {}

  @Post()
  create(@Body() createRankGroupDto: CreateRankGroupDto) {
    return this.rankGroupsService.create(createRankGroupDto);
  }

  @Get()
  findAll() {
    return this.rankGroupsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.rankGroupsService.findOne(id);
  }

  @Put(':id')
  update(
    @Param('id') id: string,
    @Body() updateRankGroupDto: UpdateRankGroupDto,
  ) {
    return this.rankGroupsService.update(id, updateRankGroupDto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.rankGroupsService.remove(id);
  }
}
