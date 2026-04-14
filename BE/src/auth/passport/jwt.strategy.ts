import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthService } from '../auth.service';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from 'src/entity/user.entity';
import { Blacklist } from 'src/entity/blacklist.entity';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,

    @InjectRepository(Blacklist)
    private readonly blacklistRepository: Repository<Blacklist>,

    private readonly authService: AuthService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: process.env.JWT_SECRET,
    });
  }

  async validate(payload: any) {
    console.log('Thông tin JWT:', payload);

    const blacklisted = await this.blacklistRepository.findOne({
      where: { token: payload.jti },
    });

    if (blacklisted) {
      throw new UnauthorizedException('Token đã nằm trong danh sách chặn');
    }

    const user = await this.userRepository.findOne({
      where: { id: payload.id },
      relations: [
        'unit',
        'userRoles',
        'userRoles.role',
        'userRoles.role.rolePermissions',
        'userRoles.role.rolePermissions.permission',
      ],
    });

    if (!user) {
      throw new UnauthorizedException('Không tìm thấy người dùng');
    }

    const roles = user.userRoles.map((ur) => ur.role.name);
    const permissions = user.userRoles.flatMap((ur) =>
      ur.role.rolePermissions.map((rp) => rp.permission.name),
    );

    console.log('Vai trò của người dùng:', roles);
    console.log('Quyền của người dùng:', permissions);

    return {
      ...user,
      roles,
      permissions,
    };
  }
}
