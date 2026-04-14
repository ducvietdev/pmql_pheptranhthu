import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
  Request,
  Query,
  BadRequestException,
  Delete,
  Put,
  NotFoundException,
  Patch,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { UsersService } from './users.service';
import { ApiBearerAuth, ApiBody, ApiConsumes } from '@nestjs/swagger';
import { GetAllUsersDto } from './dto/pagination.dto';
import { UpdateUserDTO } from './dto/update-user.dto';
import { Permissions } from 'src/decorator/permissions.decorator';
import { Roles } from 'src/decorator/roles.decorator';
import { AssignRoleDTO } from './dto/assign-role.dto';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import * as path from 'path';
import { CreateUserDTO } from './dto/create-user.dto';
import { Public } from 'src/decorator/public.decorator';
import { JwtAuthGuard } from 'src/auth/passport/jwt-auth.guard';
import { User } from 'src/entity/user.entity';

@ApiBearerAuth('access-token')
@Controller('users')
export class UsersController {
  constructor(private userService: UsersService) {}

  @Get('/profile')
  @UseGuards(JwtAuthGuard)
  async getProfile(@Request() req: any): Promise<any> {
    const user = req.user;
    return {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      phoneNumber: user.phoneNumber,
      avatarUrl: user.avatarUrl,
      blocked: user.blocked,
      createdAt: user.createdAt,
      unitId: user.unitId,
      militaryIdNumber: user.militaryIdNumber,
      rankId: user.rankId,
      residentialAddress: user.residentialAddress,
      distanceToUnit: user.distanceToUnit,
      roles: user.roles,
      permissions: user.permissions,
    };
  }

  @Get('/list-all-user')
  @UseGuards(JwtAuthGuard)
  @Roles('SUPER_ADMIN', 'ADMIN')
  async getAllUsers(@Query() query: GetAllUsersDto, @Request() req: any) {
    const { page = '1', pageSize = '10', orderBy, role, scope } = query;
    let orderByObj: any = undefined;
    if (orderBy) {
      const [field, sort] = orderBy.split(':');
      orderByObj = {
        [field]: sort === 'desc' ? 'DESC' : 'ASC',
      };
    }

    return this.userService.getAllUsers({
      page: Number(page),
      pageSize: Number(pageSize),
      orderBy: orderByObj,
      role,
      scope,
      requester: req.user,
    });
  }

  @Roles('SUPER_ADMIN', 'ADMIN')
  @Post('/create-user')
  async create(@Body() createUserDTO: CreateUserDTO) {
    return await this.userService.createUser(createUserDTO);
  }

  @Put('/update-user')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async updateUser(
    @Query('userId') userId: string,
    @Body() updateUserDTO: UpdateUserDTO,
  ) {
    const updated = await this.userService.updateUser(userId, updateUserDTO);
    return {
      status: 'success',
      statusCode: 200,
      message: 'Cập nhật người dùng thành công',
      data: updated,
    };
  }

  @Delete('/delete-user')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async deleteUser(@Query('userId') userId: string) {
    if (!userId) {
      throw new BadRequestException('Vui lòng cung cấp ID người dùng');
    }
    await this.userService.deleteUser(userId);
    return {
      status: 'success',
      statusCode: 200,
      message: `Đã xóa người dùng có id ${userId} thành công`,
    };
  }

  @Get('/detail-user')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async getUserById(@Query('userId') userId: string) {
    if (!userId) {
      throw new BadRequestException('Vui lòng cung cấp ID người dùng');
    }
    return await this.userService.getUserById(userId);
  }

  @Get('/get-user-by-email')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async getUserByEmail(@Query('email') email: string) {
    if (!email) {
      throw new BadRequestException('Vui lòng cung cấp email');
    }
    return await this.userService.getUserByEmail(email);
  }

  @Patch('/block-user')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async blockUser(@Query('userId') userId: string) {
    if (!userId) {
      throw new BadRequestException('Vui lòng cung cấp ID người dùng');
    }
    const updatedUser = await this.userService.blockUser(userId);
    return {
      status: 'success',
      statusCode: 200,
      message: `Người dùng có id ${userId} đã ${updatedUser.blocked ? 'bị khóa' : 'được mở khóa'}`,
    };
  }

  @Post('/assign-role')
  @Roles('SUPER_ADMIN', 'ADMIN')
  async assignRole(@Body() dto: AssignRoleDTO) {
    return this.userService.assignRole(dto);
  }

  @Post('/upload-avatar')
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/avatar',
        filename: (req, file, cb) => {
          if (!file || !file.originalname) {
            cb(new BadRequestException('Không có tệp được tải lên'), '');
            return;
          }
          const ext = path.extname(file.originalname);
          const filename = `${Date.now()}-${file.originalname}`;
          cb(null, filename);
        },
      }),
      fileFilter: (req, file, cb) => {
        const allowedMimeTypes = ['image/jpeg', 'image/png', 'image/jpg'];
        if (!allowedMimeTypes.includes(file.mimetype)) {
          cb(new BadRequestException('Chỉ cho phép tệp ảnh'), false);
        } else {
          cb(null, true);
        }
      },
      limits: { fileSize: 2 * 1024 * 1024 },
    }),
  )
  async uploadAvatar(
    @Request() req: any,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('Không có tệp được tải lên');
    }
    const avatarUrl = `/uploads/avatar/${file.filename}`;
    return this.userService.uploadAvatar(req.user.id, avatarUrl);
  }
}
