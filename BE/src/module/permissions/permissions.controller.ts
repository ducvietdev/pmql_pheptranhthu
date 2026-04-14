import {
  Controller,
  Get,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { PermissionsService } from './permissions.service';
import { GetAllPermissionsDTO } from './dto/pagination.dto';
import { Public } from 'src/decorator/public.decorator';

@ApiBearerAuth('access-token')
@Controller('permissions')
export class PermissionsController {
  constructor(private permissionService: PermissionsService) {}

  @Public()
  @Get('/list-all-permission')
  async getAllPermissions(@Query() query: GetAllPermissionsDTO) {
    const { page = '1', pageSize = '10', orderBy } = query;

    // Xử lý orderBy string (vd: 'createdAt:desc')
    const [field, direction] = orderBy?.split(':') ?? [];
    const orderByObj =
      field && direction
        ? { [field]: direction.toUpperCase() as 'ASC' | 'DESC' }
        : undefined;

    return this.permissionService.getAllPermissions({
      page: Number(page),
      pageSize: Number(pageSize),
      orderBy: orderByObj,
    });
  }
}
