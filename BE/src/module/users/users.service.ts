import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateUserDTO } from './dto/create-user.dto';
import { SignupResponse } from './user';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';
import { UpdateUserDTO } from './dto/update-user.dto';
import { AssignRoleDTO } from './dto/assign-role.dto';
import { User } from 'src/entity/user.entity';
import { Role } from 'src/entity/role.entity';
import { UserRole } from 'src/entity/user-role.entity';
import { Unit } from 'src/entity/unit.entity';
import { Rank } from 'src/entity/rank.entity';
import { LeaveBalance } from 'src/entity/leave-balance.entity';
import { LeaveType } from 'src/entity/leave-type.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,

    @InjectRepository(Role)
    private roleRepository: Repository<Role>,

    @InjectRepository(UserRole)
    private userRoleRepository: Repository<UserRole>,

    @InjectRepository(Unit)
    private unitRepository: Repository<Unit>,

    @InjectRepository(Rank)
    private rankRepository: Repository<Rank>,

    @InjectRepository(LeaveBalance)
    private leaveBalanceRepository: Repository<LeaveBalance>,

    @InjectRepository(LeaveType)
    private leaveTypeRepository: Repository<LeaveType>,

    private jwtService: JwtService,
  ) {}

  private async ensureDefaultLeaveBalances(userIds: string[]) {
    if (userIds.length === 0) {
      return;
    }

    const currentYear = new Date().getFullYear();
    const leaveTypes = await this.leaveTypeRepository.find();
    if (leaveTypes.length === 0) {
      return;
    }

    const existingBalances = await this.leaveBalanceRepository.find({
      where: userIds.map((userId) => ({ userId, year: currentYear })),
    });
    const existingKeys = new Set(
      existingBalances.map((item) => `${item.userId}:${item.leaveTypeId}:${item.year}`),
    );

    const balancesToCreate: LeaveBalance[] = [];
    for (const userId of userIds) {
      for (const leaveType of leaveTypes) {
        const key = `${userId}:${leaveType.id}:${currentYear}`;
        if (existingKeys.has(key)) {
          continue;
        }

        balancesToCreate.push(
          this.leaveBalanceRepository.create({
            userId,
            leaveTypeId: leaveType.id,
            year: currentYear,
            totalDays: Number(leaveType.defaultDays ?? 0),
            usedDays: 0,
          }),
        );
      }
    }

    if (balancesToCreate.length > 0) {
      await this.leaveBalanceRepository.save(balancesToCreate);
    }
  }

  private async getAccessibleUnitIds(unitId: string): Promise<string[]> {
    const units = await this.unitRepository.find({
      select: ['id', 'parentId'],
    });

    const allowed = new Set<string>([unitId]);
    let changed = true;

    while (changed) {
      changed = false;
      for (const unit of units) {
        if (unit.parentId && allowed.has(unit.parentId) && !allowed.has(unit.id)) {
          allowed.add(unit.id);
          changed = true;
        }
      }
    }

    return [...allowed];
  }

  async getAllUsers(params: {
    page: number;
    pageSize: number;
    orderBy?: Record<string, 'ASC' | 'DESC'>;
    role?: string;
    scope?: 'ALL' | 'ACCOUNT' | 'SOLDIER';
    requester?: any;
  }) {
    const { page, pageSize, orderBy, role, scope = 'ALL', requester } = params;
    const query = this.userRepository
      .createQueryBuilder('user')
      .distinct(true)
      .leftJoinAndSelect('user.unit', 'unit')
      .leftJoinAndSelect('user.rank', 'rank')
      .leftJoinAndSelect('user.userRoles', 'userRole')
      .leftJoinAndSelect('userRole.role', 'role');

    const requesterRoles: string[] = requester?.roles ?? [];
    const isSuperAdmin = requesterRoles.includes('SUPER_ADMIN');
    if (!isSuperAdmin) {
      if (requester?.unitId) {
        const accessibleUnitIds = await this.getAccessibleUnitIds(requester.unitId);
        query.andWhere('user.unitId IN (:...accessibleUnitIds)', { accessibleUnitIds });
      } else if (requester?.id) {
        query.andWhere('user.id = :requesterId', { requesterId: requester.id });
      }
    }

    if (role) {
      query.andWhere('role.name = :role', { role });
    }

    if (scope === 'ACCOUNT') {
      query.andWhere('role.name IN (:...accountRoles)', {
        accountRoles: ['SUPER_ADMIN', 'ADMIN'],
      });
    }

    if (scope === 'SOLDIER') {
      query.andWhere('role.name = :soldierRole', { soldierRole: 'USER' });
    }

    if (orderBy && typeof orderBy === 'object') {
      const [field, direction] = Object.entries(orderBy)[0] ?? [];
      if (field) {
        query.orderBy(`user.${field}`, direction as 'ASC' | 'DESC');
      }
    } else {
      query.orderBy('user.createdAt', 'DESC');
    }

    query.skip((page - 1) * pageSize).take(pageSize);

    const [users, total] = await query.getManyAndCount();

    await this.ensureDefaultLeaveBalances(users.map((user) => user.id));

    const balances = users.length
      ? await this.leaveBalanceRepository.find({
          where: users.map((user) => ({ userId: user.id })),
          relations: ['leaveType'],
          order: { year: 'DESC' },
        })
      : [];

    const balancesByUserId = new Map<string, LeaveBalance[]>();
    for (const balance of balances) {
      const current = balancesByUserId.get(balance.userId) ?? [];
      current.push(balance);
      balancesByUserId.set(balance.userId, current);
    }

    for (const user of users) {
      user.leaveBalances = balancesByUserId.get(user.id) ?? [];
    }

    return {
      data: users,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async createUser(payload: CreateUserDTO): Promise<SignupResponse> {
    const existingUser = await this.userRepository.findOne({
      where: { email: payload.email },
    });
    if (existingUser) {
      throw new BadRequestException('Email bạn cung cấp đã được sử dụng');
    }

    if (!payload.unitId) {
      throw new BadRequestException('Người dùng thuộc vai trò USER phải gắn với một đơn vị');
    }

    if (payload.rankId) {
      const rank = await this.rankRepository.findOne({ where: { id: payload.rankId } });
      if (!rank) {
        throw new BadRequestException('Cấp bậc được chọn không tồn tại trong hệ thống');
      }
    }

    const unit = await this.unitRepository.findOne({ where: { id: payload.unitId } });
    if (!unit) {
      throw new BadRequestException('Đơn vị được chọn không tồn tại trong hệ thống');
    }

    const hash = await this.encryptPassword(payload.password, 10);
    const user = this.userRepository.create({ ...payload, password: hash });
    const savedUser = await this.userRepository.save(user);
    await this.ensureDefaultLeaveBalances([savedUser.id]);

    // Tự động gán vai trò USER mặc định
    const userRole = await this.roleRepository.findOne({
      where: { name: 'USER' },
    });
    if (userRole) {
      const userRoleAssignment = this.userRoleRepository.create({
        user: savedUser,
        role: userRole,
      });
      await this.userRoleRepository.save(userRoleAssignment);
    }

    return { email: savedUser.email, id: savedUser.id };
  }

  async updateUser(id: string, updateUserDto: UpdateUserDTO): Promise<User> {
    if (updateUserDto.unitId === '') {
      throw new BadRequestException('Đơn vị trực thuộc không hợp lệ');
    }

    const user = await this.userRepository.findOneBy({ id });
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }

    if (updateUserDto.email && updateUserDto.email !== user.email) {
      const existingUser = await this.userRepository.findOne({
        where: { email: updateUserDto.email },
      });
      if (existingUser && existingUser.id !== id) {
        throw new BadRequestException('Email bạn cung cấp đã được sử dụng');
      }
    }

    if (updateUserDto.unitId) {
      const unit = await this.unitRepository.findOne({
        where: { id: updateUserDto.unitId },
      });
      if (!unit) {
        throw new BadRequestException('Đơn vị được chọn không tồn tại trong hệ thống');
      }
    }

    if (updateUserDto.rankId) {
      const rank = await this.rankRepository.findOne({
        where: { id: updateUserDto.rankId },
      });
      if (!rank) {
        throw new BadRequestException('Cấp bậc được chọn không tồn tại trong hệ thống');
      }
    }

    const updatePayload: Partial<User> = {
      ...updateUserDto,
    };

    if (updateUserDto.password) {
      updatePayload.password = await this.encryptPassword(updateUserDto.password, 10);
    } else {
      delete updatePayload.password;
    }

    await this.userRepository.update(id, updatePayload);
    await this.ensureDefaultLeaveBalances([id]);
    return this.userRepository.findOne({
      where: { id },
      relations: ['unit', 'rank'],
    }) as Promise<User>;
  }

  async deleteUser(id: string): Promise<User> {
    const user = await this.userRepository.findOneByOrFail({ id });
    await this.userRepository.remove(user);
    return user;
  }

  async getUserById(id: string): Promise<User | null> {
    await this.ensureDefaultLeaveBalances([id]);
    const user = await this.userRepository.findOne({
      where: { id },
      relations: ['unit', 'rank', 'userRoles', 'userRoles.role'],
    });
    if (!user) {
      return null;
    }

    user.leaveBalances = await this.leaveBalanceRepository.find({
      where: { userId: id },
      relations: ['leaveType'],
      order: { year: 'DESC' },
    });
    return user;
  }

  async getUserByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { email },
      relations: ['unit', 'rank'],
    });
  }

  async blockUser(userId: string): Promise<User> {
    const user = await this.userRepository.findOneBy({ id: userId });
    if (!user) {
      throw new NotFoundException(
        `Không tìm thấy người dùng với id ${userId}`,
      );
    }
    user.blocked = !user.blocked;
    return this.userRepository.save(user);
  }

  async assignRole(dto: AssignRoleDTO) {
    const { userId, roleId } = dto;

    const user = await this.userRepository.findOneBy({ id: userId });
    if (!user) throw new NotFoundException('Không tìm thấy người dùng');

    const role = await this.roleRepository.findOneBy({ id: roleId });
    if (!role) throw new NotFoundException('Không tìm thấy vai trò');

    if (role.name === 'USER' && !user.unitId) {
      throw new BadRequestException(
        'Không thể gán vai trò USER khi người dùng chưa thuộc đơn vị nào',
      );
    }

    // Kiểm tra xem user đã có role này chưa
    const existingUserRole = await this.userRoleRepository.findOne({
      where: { userId, roleId },
    });

    if (existingUserRole) {
      throw new BadRequestException('Người dùng đã có vai trò này');
    }

    const userRole = this.userRoleRepository.create({
      user,
      role,
    });
    return await this.userRoleRepository.save(userRole);
  }

  async uploadAvatar(userId: string, avatarUrl: string): Promise<User> {
    const user = await this.userRepository.findOneBy({ id: userId });
    if (!user) {
      throw new NotFoundException('Không tìm thấy người dùng');
    }
    user.avatarUrl = avatarUrl;
    return this.userRepository.save(user);
  }

  async encryptPassword(plainText: string, saltRounds: number) {
    return await bcrypt.hash(plainText, saltRounds);
  }

  async decryptPassword(plainText: string, hash: string) {
    return await bcrypt.compare(plainText, hash);
  }
}
