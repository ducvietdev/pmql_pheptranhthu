import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from 'src/decorator/permissions.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermissions) return true;

    const { user } = context.switchToHttp().getRequest();

    console.log(`Đang kiểm tra quyền: ${requiredPermissions}`);

    console.log('Thông tin user từ request:', user);

    if (!user)
      throw new ForbiddenException('Không tìm thấy thông tin người dùng');

    // ✅ ADMIN bypass
    if (user.roles?.includes('ADMIN')) {
      console.log('Người dùng là ADMIN. Bỏ qua kiểm tra quyền.');
      return true;
    }

    const userPermissions = user.permissions || [];

    const hasPermission = requiredPermissions.every((perm) =>
      userPermissions.includes(perm),
    );

    if (!hasPermission) {
      console.log(`Thiếu quyền: ${requiredPermissions}`);
      throw new ForbiddenException('Bạn không có đủ quyền để thực hiện thao tác này');
    }

    return true;
  }
}
