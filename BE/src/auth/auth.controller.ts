import {
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
  Request,
  BadRequestException,
  Put,
} from '@nestjs/common';
import { ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LoginDTO } from './dto/login.dto';
import { CreateUserDTO } from 'src/module/users/dto/create-user.dto';
import { ForgotPasswordDTO } from './dto/forgot-password.dto';
import { ResetPasswordDTO } from './dto/reset-password.dto';
import { ChangePasswordDTO } from './dto/change-password.dto';
import { Public } from 'src/decorator/public.decorator';
import { JwtAuthGuard } from './passport/jwt-auth.guard';

@ApiBearerAuth('access-token')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  // ✅ Get user profile (protected)
  @UseGuards(JwtAuthGuard)
  @Get('/profile')
  async getProfile(@Request() req: any) {
    return req.user;
  }

  // ✅ Signup (public)
  @Public()
  @Post('/signup')
  async create(@Body() createUserDTO: CreateUserDTO) {
    return await this.authService.signup(createUserDTO);
  }

  // ✅ Login (public)
  @Public()
  @Post('/login')
  async login(@Body() loginDTO: LoginDTO, @Request() req: any) {
    return await this.authService.login(loginDTO, req);
  }

  // ✅ Forgot password (public)
  @Public()
  @Post('/forgot-password')
  async forgotPassword(@Body() forgotPassword: ForgotPasswordDTO) {
    if (!forgotPassword.email) {
      throw new BadRequestException('Vui lòng nhập email');
    }
    return this.authService.forgotPassword(forgotPassword.email);
  }

  // ✅ Reset password (public)
  @Public()
  @Post('/reset-password')
  async resetPassword(@Body() resetPassword: ResetPasswordDTO) {
    const { token, newPassword } = resetPassword;
    if (!token || !newPassword) {
      throw new BadRequestException(
        'Vui lòng cung cấp mã đặt lại và mật khẩu mới',
      );
    }
    return this.authService.resetPassword(token, newPassword);
  }

  // ✅ Logout (protected)
  @UseGuards(JwtAuthGuard)
  @Post('/logout')
  async logout(@Request() req: any) {
    const token = req.headers.authorization?.split(' ')[1];
    return this.authService.logout(req.user.id, token);
  }

  // ✅ Change password (protected)
  @UseGuards(JwtAuthGuard)
  @Put('/change-password')
  async changePassword(
    @Request() req: any,
    @Body() changePasswordDTO: ChangePasswordDTO,
  ) {
    return this.authService.changePassword(req.user.id, changePasswordDTO);
  }
}
