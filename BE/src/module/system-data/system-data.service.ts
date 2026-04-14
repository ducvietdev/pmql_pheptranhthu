import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as fs from 'fs/promises';
import * as path from 'path';
import { UnitType } from 'src/entity/unit-type.entity';
import { Rank } from 'src/entity/rank.entity';
import {
  LeaveRequestMode,
  LeaveType,
  LeaveTypeEnum,
} from 'src/entity/leave-type.entity';
import { Unit } from 'src/entity/unit.entity';
import { Soldier } from 'src/entity/soldier.entity';
import { User } from 'src/entity/user.entity';
import { Role } from 'src/entity/role.entity';
import { UserRole } from 'src/entity/user-role.entity';

type ExportedPayload = {
  metadata: {
    exportedAt: string;
    version: string;
  };
  unitTypes: Array<{
    code: string;
    name: string;
    description?: string;
    orderIndex: number;
  }>;
  ranks: Array<{
    code: string;
    name: string;
    description?: string;
    orderIndex: number;
  }>;
  leaveTypes: Array<{
    code: string;
    name: string;
    description?: string;
    requestMode: string;
    defaultDays?: number;
    fixedAnnualQuota?: boolean;
    requiresWeekNumber?: boolean;
    scheduleDescription?: string;
    unitTypeQuotaConfig?: Array<{ unitTypeCode: string; percentage: number }>;
    orderIndex: number;
  }>;
  units: Array<{
    code: string;
    name: string;
    parentCode?: string | null;
    unitTypeCode?: string;
    level: number;
    commander?: string;
    notes?: string;
  }>;
  users: Array<{
    email: string;
    passwordHash: string;
    firstName?: string;
    lastName?: string;
    phoneNumber?: string;
    blocked: boolean;
    unitCode?: string | null;
    roles: string[];
  }>;
  soldiers: Array<{
    fullName: string;
    unitCode: string;
    rankCode?: string;
    militaryIdNumber?: string;
    residentialAddress?: string;
    distanceToUnit?: number;
    enlistmentDate?: string;
    yearsOfService: number;
    totalLeaveDays: number;
    usedLeaveDays: number;
    notes?: string;
  }>;
};

@Injectable()
export class SystemDataService {
  constructor(
    @InjectRepository(UnitType)
    private readonly unitTypeRepo: Repository<UnitType>,
    @InjectRepository(Rank)
    private readonly rankRepo: Repository<Rank>,
    @InjectRepository(LeaveType)
    private readonly leaveTypeRepo: Repository<LeaveType>,
    @InjectRepository(Unit)
    private readonly unitRepo: Repository<Unit>,
    @InjectRepository(Soldier)
    private readonly soldierRepo: Repository<Soldier>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Role)
    private readonly roleRepo: Repository<Role>,
    @InjectRepository(UserRole)
    private readonly userRoleRepo: Repository<UserRole>,
  ) {}

  async exportData(): Promise<ExportedPayload> {
    const [unitTypes, ranks, leaveTypes, units, users, roles] = await Promise.all([
      this.unitTypeRepo.find({ order: { orderIndex: 'ASC' } }),
      this.rankRepo.find({ order: { orderIndex: 'ASC' } }),
      this.leaveTypeRepo.find({ order: { orderIndex: 'ASC' } }),
      this.unitRepo.find({ order: { level: 'ASC', code: 'ASC' } }),
      this.userRepo.find({ relations: ['userRoles', 'userRoles.role'] }),
      this.roleRepo.find(),
    ]);

    const unitById = new Map(units.map((u) => [u.id, u]));
    const roleById = new Map(roles.map((r) => [r.id, r]));

    const soldiers = await this.soldierRepo.find({
      relations: ['unit', 'rank'],
      order: { fullName: 'ASC' },
    });

    return {
      metadata: {
        exportedAt: new Date().toISOString(),
        version: '1.0.0',
      },
      unitTypes: unitTypes.map((item) => ({
        code: item.code,
        name: item.name,
        description: item.description,
        orderIndex: item.orderIndex,
      })),
      ranks: ranks.map((item) => ({
        code: item.code,
        name: item.name,
        description: item.description,
        orderIndex: item.orderIndex,
      })),
      leaveTypes: leaveTypes.map((item) => ({
        code: item.code,
        name: item.name,
        description: item.description,
        requestMode: item.requestMode,
        defaultDays: Number(item.defaultDays ?? 0),
        fixedAnnualQuota: item.fixedAnnualQuota,
        requiresWeekNumber: item.requiresWeekNumber,
        scheduleDescription: item.scheduleDescription,
        unitTypeQuotaConfig: item.unitTypeQuotaConfig,
        orderIndex: item.orderIndex,
      })),
      units: units.map((item) => ({
        code: item.code,
        name: item.name,
        parentCode: item.parentId ? unitById.get(item.parentId)?.code : null,
        unitTypeCode: item.unitTypeId
          ? unitTypes.find((ut) => ut.id === item.unitTypeId)?.code
          : undefined,
        level: item.level,
        commander: item.commander,
        notes: item.notes,
      })),
      users: users.map((item) => ({
        email: item.email,
        passwordHash: item.password,
        firstName: item.firstName,
        lastName: item.lastName,
        phoneNumber: item.phoneNumber,
        blocked: item.blocked,
        unitCode: item.unitId ? unitById.get(item.unitId)?.code ?? null : null,
        roles: (item.userRoles ?? [])
          .map((ur) => roleById.get(ur.roleId)?.name || ur.role?.name)
          .filter((roleName): roleName is string => Boolean(roleName)),
      })),
      soldiers: soldiers.map((item) => ({
        fullName: item.fullName,
        unitCode: item.unit?.code ?? '',
        rankCode: item.rank?.code,
        militaryIdNumber: item.militaryIdNumber,
        residentialAddress: item.residentialAddress,
        distanceToUnit:
          item.distanceToUnit != null ? Number(item.distanceToUnit) : undefined,
        enlistmentDate: item.enlistmentDate
          ? new Date(item.enlistmentDate).toISOString().slice(0, 10)
          : undefined,
        yearsOfService: Number(item.yearsOfService ?? 0),
        totalLeaveDays: Number(item.totalLeaveDays ?? 0),
        usedLeaveDays: Number(item.usedLeaveDays ?? 0),
        notes: item.notes,
      })),
    };
  }

  async backupToFile() {
    const payload = await this.exportData();
    const backupDir = path.join(process.cwd(), 'backups');
    await fs.mkdir(backupDir, { recursive: true });

    const fileName = `backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    const fullPath = path.join(backupDir, fileName);

    await fs.writeFile(fullPath, JSON.stringify(payload, null, 2), 'utf-8');

    return {
      fileName,
      fullPath,
      generatedAt: payload.metadata.exportedAt,
    };
  }

  async importFromJson(raw: string) {
    let payload: ExportedPayload;
    try {
      payload = JSON.parse(raw);
    } catch {
      throw new BadRequestException('File import không phải JSON hợp lệ');
    }

    if (!payload || !Array.isArray(payload.units) || !Array.isArray(payload.users)) {
      throw new BadRequestException('Dữ liệu import thiếu cấu trúc cần thiết');
    }

    await this.upsertCatalogs(payload);
    const unitsByCode = await this.upsertUnits(payload.units);
    const ranksByCode = await this.getRanksByCode();
    await this.upsertUsers(payload.users, unitsByCode);
    await this.upsertSoldiers(payload.soldiers ?? [], unitsByCode, ranksByCode);

    return {
      message: 'Import dữ liệu thành công',
      summary: {
        unitTypes: payload.unitTypes?.length ?? 0,
        ranks: payload.ranks?.length ?? 0,
        leaveTypes: payload.leaveTypes?.length ?? 0,
        units: payload.units?.length ?? 0,
        users: payload.users?.length ?? 0,
        soldiers: payload.soldiers?.length ?? 0,
      },
    };
  }

  private async upsertCatalogs(payload: ExportedPayload) {
    for (const item of payload.unitTypes ?? []) {
      let existing = await this.unitTypeRepo.findOne({ where: { code: item.code } });
      if (!existing) {
        existing = this.unitTypeRepo.create(item);
      } else {
        Object.assign(existing, item);
      }
      await this.unitTypeRepo.save(existing);
    }

    for (const item of payload.ranks ?? []) {
      let existing = await this.rankRepo.findOne({ where: { code: item.code } });
      if (!existing) {
        existing = this.rankRepo.create(item);
      } else {
        Object.assign(existing, item);
      }
      await this.rankRepo.save(existing);
    }

    for (const item of payload.leaveTypes ?? []) {
      const code = item.code as LeaveTypeEnum;
      let existing: LeaveType | null = await this.leaveTypeRepo.findOne({
        where: { code },
      });

      if (!existing) {
        existing = this.leaveTypeRepo.create({
          ...item,
          code,
          requestMode: item.requestMode as LeaveRequestMode,
        });
      } else {
        Object.assign(existing, {
          ...item,
          code,
          requestMode: item.requestMode as LeaveRequestMode,
        });
      }

      await this.leaveTypeRepo.save(existing);
    }
  }

  private async upsertUnits(
    units: ExportedPayload['units'],
  ): Promise<Map<string, Unit>> {
    const unitTypes = await this.unitTypeRepo.find();
    const unitTypeByCode = new Map(unitTypes.map((item) => [item.code, item]));

    const sorted = [...units].sort(
      (a, b) => a.code.split('.').length - b.code.split('.').length,
    );
    const unitsByCode = new Map<string, Unit>();

    for (const item of sorted) {
      const parent = item.parentCode ? unitsByCode.get(item.parentCode) : undefined;
      const unitType = item.unitTypeCode
        ? unitTypeByCode.get(item.unitTypeCode)
        : undefined;

      let existing = await this.unitRepo.findOne({ where: { code: item.code } });
      if (!existing) {
        existing = this.unitRepo.create({
          code: item.code,
          name: item.name,
          parentId: parent?.id ?? null,
          unitTypeId: unitType?.id,
          level: item.level,
          commander: item.commander,
          notes: item.notes,
        });
      } else {
        existing.name = item.name;
        existing.parentId = parent?.id ?? null;
        existing.unitTypeId = unitType?.id;
        existing.level = item.level;
        existing.commander = item.commander as any;
        existing.notes = item.notes as any;
      }

      existing = await this.unitRepo.save(existing);
      unitsByCode.set(item.code, existing);
    }

    return unitsByCode;
  }

  private async getRanksByCode(): Promise<Map<string, Rank>> {
    const ranks = await this.rankRepo.find();
    return new Map(ranks.map((item) => [item.code, item]));
  }

  private async upsertUsers(
    users: ExportedPayload['users'],
    unitsByCode: Map<string, Unit>,
  ) {
    const roles = await this.roleRepo.find();
    const rolesByName = new Map(roles.map((item) => [item.name, item]));

    for (const item of users) {
      let existing = await this.userRepo.findOne({ where: { email: item.email } });
      if (!existing) {
        existing = this.userRepo.create({
          email: item.email,
          password: item.passwordHash,
        });
      }

      existing.firstName = item.firstName;
      existing.lastName = item.lastName;
      existing.phoneNumber = item.phoneNumber;
      existing.blocked = item.blocked;
      existing.password = item.passwordHash;
      existing.unitId = item.unitCode ? unitsByCode.get(item.unitCode)?.id : null;
      existing = await this.userRepo.save(existing);

      const currentUserRoles = await this.userRoleRepo.find({ where: { userId: existing.id } });
      const currentRoleIds = new Set(currentUserRoles.map((ur) => ur.roleId));
      const targetRoleIds = new Set(
        item.roles
          .map((name) => rolesByName.get(name)?.id)
          .filter((id): id is string => Boolean(id)),
      );

      for (const roleId of targetRoleIds) {
        if (!currentRoleIds.has(roleId)) {
          await this.userRoleRepo.save(
            this.userRoleRepo.create({
              userId: existing.id,
              roleId,
            }),
          );
        }
      }

      const toDelete = currentUserRoles
        .filter((ur) => !targetRoleIds.has(ur.roleId))
        .map((ur) => ur.id);
      if (toDelete.length > 0) {
        await this.userRoleRepo.delete(toDelete);
      }
    }
  }

  private async upsertSoldiers(
    soldiers: ExportedPayload['soldiers'],
    unitsByCode: Map<string, Unit>,
    ranksByCode: Map<string, Rank>,
  ) {
    for (const item of soldiers) {
      const unit = unitsByCode.get(item.unitCode);
      if (!unit) {
        continue;
      }

      const rank = item.rankCode ? ranksByCode.get(item.rankCode) : undefined;
      let existing = item.militaryIdNumber
        ? await this.soldierRepo.findOne({ where: { militaryIdNumber: item.militaryIdNumber } })
        : null;

      if (!existing) {
        existing = await this.soldierRepo.findOne({
          where: { fullName: item.fullName, unitId: unit.id },
        });
      }

      const payload: Partial<Soldier> = {
        fullName: item.fullName,
        unitId: unit.id,
        rankId: rank?.id,
        militaryIdNumber: item.militaryIdNumber,
        residentialAddress: item.residentialAddress,
        distanceToUnit: item.distanceToUnit,
        enlistmentDate: item.enlistmentDate ? new Date(item.enlistmentDate) : undefined,
        yearsOfService: Number(item.yearsOfService ?? 0),
        totalLeaveDays: Number(item.totalLeaveDays ?? 0),
        usedLeaveDays: Number(item.usedLeaveDays ?? 0),
        notes: item.notes,
      };

      if (!existing) {
        await this.soldierRepo.save(this.soldierRepo.create(payload));
        continue;
      }

      Object.assign(existing, payload);
      await this.soldierRepo.save(existing);
    }
  }
}
