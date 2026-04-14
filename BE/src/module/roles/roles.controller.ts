import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  NotFoundException,
} from '@nestjs/common';
import { RolesService } from './roles.service';
import { CreateRoleDTO } from './dto/create-role.dto';
import { UpdateRoleDTO } from './dto/update-role.dto';
import { ApiBearerAuth } from '@nestjs/swagger';
import { GetAllRolesDTO } from './dto/pagination.dto';
import { Permissions } from 'src/decorator/permissions.decorator';
import { Roles } from 'src/decorator/roles.decorator';
import { Role } from 'src/entity/role.entity';

@ApiBearerAuth('access-token')
@Controller('roles')
export class RolesController {
  constructor(private roleService: RolesService) {}

  @Get('/list-all-role')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async getAllRoles(@Query() query: GetAllRolesDTO) {
    const { page = '1', pageSize = '10' } = query;
    return this.roleService.getAllRoles({
      page: Number(page),
      pageSize: Number(pageSize),
    });
  }

  @Post('/create-role')
  @Roles('SUPER_ADMIN')
  async create(@Body() createRoleDTO: CreateRoleDTO) {
    return this.roleService.createRole(createRoleDTO);
  }

  @Put('/update-role/:roleId')
  @Roles('SUPER_ADMIN')
  async update(
    @Param('roleId') roleId: string,
    @Body() dto: UpdateRoleDTO,
  ) {
    return this.roleService.updateRole(roleId, dto);
  }

  @Delete('/delete-role/:roleId')
  @Roles('SUPER_ADMIN')
  async delete(@Param('roleId') roleId: string) {
    return this.roleService.deleteRole(roleId);
  }

  @Get('/detail-role/:roleId')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async getRoleById(@Param('roleId') roleId: string): Promise<Role> {
    const role = await this.roleService.getRoleById(roleId);
    if (!role) {
      throw new NotFoundException('Không tìm thấy vai trò');
    }
    return role;
  }
}
