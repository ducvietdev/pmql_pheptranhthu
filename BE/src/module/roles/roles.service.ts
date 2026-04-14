import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { CreateRoleDTO } from './dto/create-role.dto';
import { UpdateRoleDTO } from './dto/update-role.dto';
import { Role } from 'src/entity/role.entity';
import { RolePermission } from 'src/entity/role-permission.entity';
import { Permission } from 'src/entity/permission.entity';

@Injectable()
export class RolesService {
  constructor(
    @InjectRepository(Role)
    private roleRepository: Repository<Role>,

    @InjectRepository(RolePermission)
    private rolePermissionRepository: Repository<RolePermission>,

    @InjectRepository(Permission)
    private permissionRepository: Repository<Permission>,
  ) {}

  async createRole(createRoleDTO: CreateRoleDTO) {
    const { name, description, permissionIds = [] } = createRoleDTO;

    const role = this.roleRepository.create({ name, description });
    await this.roleRepository.save(role);

    if (permissionIds.length > 0) {
      const permissions = await this.permissionRepository.findBy({
        id: In(permissionIds),
      });

      const rolePermissions = permissions.map((permission) => {
        const rp = new RolePermission();
        rp.role = role;
        rp.permission = permission;
        return rp;
      });

      await this.rolePermissionRepository.save(rolePermissions);
    }

    return this.getRoleById(role.id);
  }

  async updateRole(id: string, dto: UpdateRoleDTO) {
    const role = await this.roleRepository.findOne({ where: { id } });
    if (!role) throw new NotFoundException('Không tìm thấy vai trò');

    role.name = dto.name ?? role.name;
    role.description = dto.description ?? role.description;
    await this.roleRepository.save(role);

    if (dto.permissionIds !== undefined) {
      await this.rolePermissionRepository.delete({ role: { id } });

      const permissionIds = dto.permissionIds;
      if (permissionIds.length > 0) {
        const permissions = await this.permissionRepository.findBy({
          id: In(permissionIds),
        });

        const newRolePermissions = permissions.map((permission) => {
          const rp = new RolePermission();
          rp.role = role;
          rp.permission = permission;
          return rp;
        });

        await this.rolePermissionRepository.save(newRolePermissions);
      }
    }

    return this.getRoleById(id);
  }

  async getAllRoles(params: { page?: number; pageSize?: number } = {}) {
    const { page = 1, pageSize = 10 } = params;

    const [roles, total] = await this.roleRepository.findAndCount({
      skip: (page - 1) * pageSize,
      take: pageSize,
      relations: ['rolePermissions', 'rolePermissions.permission'],
      order: { name: 'ASC' },
    });

    return {
      data: roles,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async deleteRole(id: string) {
    return await this.roleRepository.delete(id);
  }

  async getRoleById(id: string) {
    return await this.roleRepository.findOne({
      where: { id },
      relations: ['rolePermissions', 'rolePermissions.permission'],
    });
  }
}
