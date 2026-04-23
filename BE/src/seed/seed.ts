import { DataSource } from 'typeorm';
import { Permission } from '../entity/permission.entity';
import { Role } from '../entity/role.entity';
import { RolePermission } from '../entity/role-permission.entity';
import { User } from '../entity/user.entity';
import * as bcrypt from 'bcrypt';
import * as fs from 'fs/promises';
import * as path from 'path';
import { UserRole } from '../entity/user-role.entity';
import { Unit } from '../entity/unit.entity';
import { Rank } from '../entity/rank.entity';
import { RankGroup } from '../entity/rank-group.entity';
import { UnitType } from '../entity/unit-type.entity';
import {
  LeaveRequestMode,
  LeaveType,
  LeaveTypeEnum,
} from '../entity/leave-type.entity';
import { LeaveBalance } from '../entity/leave-balance.entity';
import { Soldier } from '../entity/soldier.entity';
import { calculateLeaveDays } from '../helper/leave-days';

// 👉 Kết nối đến DataSource chính của bạn
import { AppDataSource } from '../data-source';

type PermissionSeedItem = {
  name: string;
  description?: string;
};

type RoleSeedConfig = {
  name: string;
  description: string;
  permissionNames: string[];
};

type UserSeedConfig = {
  email: string;
  password: string;
  roleName: string;
  firstName?: string;
  lastName?: string;
};

type CatalogSeedConfig = {
  code: string;
  name: string;
  description?: string;
  orderIndex?: number;
};

type RankSeedConfig = CatalogSeedConfig & {
  rankGroupCode: string;
};

type UnitTreeSeedConfig = {
  code: string;
  name: string;
  parentCode: string;
  commander?: string;
  notes?: string;
  unitTypeCode?: string;
};

type UnitAccountSeedConfig = {
  email: string;
  password: string;
  roleName: string;
  firstName?: string;
  lastName?: string;
  unitCode: string;
};

type SoldierSeedConfig = {
  fullName: string;
  unitCode: string;
  rankCode?: string;
  militaryIdNumber?: string;
  residentialAddress?: string;
  distanceToUnit?: number;
  enlistmentDate?: string;
  yearsOfService?: number;
  totalLeaveDays?: number;
  usedLeaveDays?: number;
  notes?: string;
};

const DEFAULT_PASSWORD = process.env.SEED_DEFAULT_PASSWORD || 'admin';

const DEFAULT_USERS: UserSeedConfig[] = [
  {
    email: process.env.SEED_SUPER_ADMIN_EMAIL || 'superadmin@gmail.com',
    password: process.env.SEED_SUPER_ADMIN_PASSWORD || DEFAULT_PASSWORD,
    roleName: 'SUPER_ADMIN',
    firstName: 'Super',
    lastName: 'Admin',
  },
  {
    email: process.env.SEED_ADMIN_EMAIL || 'admin@gmail.com',
    password: process.env.SEED_ADMIN_PASSWORD || DEFAULT_PASSWORD,
    roleName: 'ADMIN',
    firstName: 'System',
    lastName: 'Admin',
  },
  {
    email: process.env.SEED_USER_EMAIL || 'user@gmail.com',
    password: process.env.SEED_USER_PASSWORD || DEFAULT_PASSWORD,
    roleName: 'USER',
    firstName: 'Default',
    lastName: 'User',
  },
];

const DEFAULT_RANK_GROUPS: CatalogSeedConfig[] = [
  {
    code: 'N1_HSQ_BS',
    name: 'Nhóm HSQ/BS',
    description: 'Từ Thượng sĩ trở xuống',
    orderIndex: 1,
  },
  {
    code: 'N2_HUONG_LUONG',
    name: 'Nhóm CB hưởng lương',
    description: 'Từ Thiếu úy trở lên',
    orderIndex: 2,
  },
];

const DEFAULT_RANKS: RankSeedConfig[] = [
  { code: 'BINH_NHI', name: 'Binh nhì', orderIndex: 1, rankGroupCode: 'N1_HSQ_BS' },
  { code: 'BINH_NHAT', name: 'Binh nhất', orderIndex: 2, rankGroupCode: 'N1_HSQ_BS' },
  { code: 'HA_SI', name: 'Hạ sĩ', orderIndex: 3, rankGroupCode: 'N1_HSQ_BS' },
  { code: 'TRUNG_SI', name: 'Trung sĩ', orderIndex: 4, rankGroupCode: 'N1_HSQ_BS' },
  { code: 'THUONG_SI', name: 'Thượng sĩ', orderIndex: 5, rankGroupCode: 'N1_HSQ_BS' },
  { code: 'THIEU_UY', name: 'Thiếu úy', orderIndex: 6, rankGroupCode: 'N2_HUONG_LUONG' },
  { code: 'TRUNG_UY', name: 'Trung úy', orderIndex: 7, rankGroupCode: 'N2_HUONG_LUONG' },
  { code: 'THUONG_UY', name: 'Thượng úy', orderIndex: 8, rankGroupCode: 'N2_HUONG_LUONG' },
  { code: 'DAI_UY', name: 'Đại úy', orderIndex: 9, rankGroupCode: 'N2_HUONG_LUONG' },
];

const DEFAULT_UNIT_TYPES: CatalogSeedConfig[] = [
  { code: 'TIEU_DOI', name: 'Tiểu đội', orderIndex: 1 },
  { code: 'TRUNG_DOI', name: 'Trung đội', orderIndex: 2 },
  { code: 'DAI_DOI', name: 'Đại đội', orderIndex: 3 },
  { code: 'TIEU_DOAN', name: 'Tiểu đoàn', orderIndex: 4 },
];

const DEFAULT_LEAVE_TYPES = [
  {
    code: LeaveTypeEnum.TRANH_THU,
    name: 'Đăng ký tranh thủ theo tuần',
    description:
      'Đăng ký tranh thủ theo tuần, theo tỷ lệ phần trăm quân số từng loại đơn vị',
    requestMode: LeaveRequestMode.WEEKLY_PERCENTAGE,
    defaultDays: 0,
    fixedAnnualQuota: false,
    requiresWeekNumber: true,
    scheduleDescription: 'Theo khung thời gian tranh thủ từng tuần do đơn vị quy định',
    unitTypeQuotaConfig: [
      { unitTypeCode: 'TIEU_DOI', percentage: 10 },
      { unitTypeCode: 'TRUNG_DOI', percentage: 15 },
      { unitTypeCode: 'DAI_DOI', percentage: 20 },
      { unitTypeCode: 'TIEU_DOAN', percentage: 25 },
    ],
    orderIndex: 1,
  },
  {
    code: LeaveTypeEnum.PHEP_THUONG,
    name: 'Nghỉ phép thường',
    description: 'Nghỉ phép thường theo thời gian cụ thể',
    requestMode: LeaveRequestMode.DATE_RANGE,
    defaultDays: 12,
    fixedAnnualQuota: false,
    requiresWeekNumber: false,
    orderIndex: 2,
  },
  {
    code: LeaveTypeEnum.PHEP_DAC_BIET,
    name: 'Nghỉ phép đặc biệt',
    description: 'Mỗi quân nhân có cố định 10 ngày phép đặc biệt',
    requestMode: LeaveRequestMode.DATE_RANGE,
    defaultDays: 10,
    fixedAnnualQuota: true,
    requiresWeekNumber: false,
    orderIndex: 3,
  },
];

const DEFAULT_UNIT_TREE: UnitTreeSeedConfig[] = [
  {
    code: '001.001',
    name: 'Tiểu đoàn 1',
    parentCode: '001',
    commander: 'Nguyễn Văn Trung',
    unitTypeCode: 'TIEU_DOAN',
  },
  {
    code: '001.002',
    name: 'Tiểu đoàn 2',
    parentCode: '001',
    commander: 'Trần Hữu Quang',
    unitTypeCode: 'TIEU_DOAN',
  },
  {
    code: '001.001.001',
    name: 'Đại đội 1',
    parentCode: '001.001',
    commander: 'Lê Văn Minh',
    unitTypeCode: 'DAI_DOI',
  },
  {
    code: '001.001.002',
    name: 'Đại đội 2',
    parentCode: '001.001',
    commander: 'Phạm Anh Tuấn',
    unitTypeCode: 'DAI_DOI',
  },
  {
    code: '001.002.001',
    name: 'Đại đội 3',
    parentCode: '001.002',
    commander: 'Đỗ Quang Huy',
    unitTypeCode: 'DAI_DOI',
  },
  {
    code: '001.001.001.001',
    name: 'Trung đội 1',
    parentCode: '001.001.001',
    unitTypeCode: 'TRUNG_DOI',
  },
  {
    code: '001.001.001.002',
    name: 'Trung đội 2',
    parentCode: '001.001.001',
    unitTypeCode: 'TRUNG_DOI',
  },
  {
    code: '001.001.002.001',
    name: 'Trung đội 3',
    parentCode: '001.001.002',
    unitTypeCode: 'TRUNG_DOI',
  },
  {
    code: '001.002.001.001',
    name: 'Trung đội 4',
    parentCode: '001.002.001',
    unitTypeCode: 'TRUNG_DOI',
  },
];

const DEFAULT_UNIT_ACCOUNTS: UnitAccountSeedConfig[] = [
  {
    email: 'user_td1@gmail.com',
    password: DEFAULT_PASSWORD,
    roleName: 'USER',
    firstName: 'Nguyễn',
    lastName: 'Hoàng Sơn',
    unitCode: '001.001',
  },
  {
    email: 'user_dd1@gmail.com',
    password: DEFAULT_PASSWORD,
    roleName: 'USER',
    firstName: 'Trần',
    lastName: 'Minh Đức',
    unitCode: '001.001.001',
  },
  {
    email: 'user_dd2@gmail.com',
    password: DEFAULT_PASSWORD,
    roleName: 'USER',
    firstName: 'Lê',
    lastName: 'Thanh Tùng',
    unitCode: '001.001.002',
  },
  {
    email: 'user_dd3@gmail.com',
    password: DEFAULT_PASSWORD,
    roleName: 'USER',
    firstName: 'Phạm',
    lastName: 'Đức Long',
    unitCode: '001.002.001',
  },
  {
    email: 'user_trd1@gmail.com',
    password: DEFAULT_PASSWORD,
    roleName: 'USER',
    firstName: 'Đỗ',
    lastName: 'Minh Quân',
    unitCode: '001.001.001.001',
  },
];

const DEFAULT_SOLDIERS: SoldierSeedConfig[] = [
  {
    fullName: 'Nguyễn Văn A',
    unitCode: '001.001.001',
    rankCode: 'BINH_NHAT',
    militaryIdNumber: 'QN-001',
    residentialAddress: 'Ha Noi',
    distanceToUnit: 15,
    enlistmentDate: '2020-02-10',
    yearsOfService: 6,
    totalLeaveDays: 12,
    usedLeaveDays: 3,
  },
  {
    fullName: 'Trần Văn B',
    unitCode: '001.001.001.002',
    rankCode: 'HA_SI',
    militaryIdNumber: 'QN-002',
    residentialAddress: 'Bắc Ninh',
    distanceToUnit: 40,
    enlistmentDate: '2019-09-01',
    yearsOfService: 7,
    totalLeaveDays: 12,
    usedLeaveDays: 6,
  },
  {
    fullName: 'Lê Văn C',
    unitCode: '001.001.002.001',
    rankCode: 'TRUNG_SI',
    militaryIdNumber: 'QN-003',
    residentialAddress: 'Hải Dương',
    distanceToUnit: 62,
    enlistmentDate: '2018-03-15',
    yearsOfService: 8,
    totalLeaveDays: 12,
    usedLeaveDays: 8,
  },
  {
    fullName: 'Phạm Văn D',
    unitCode: '001.002.001.001',
    rankCode: 'THUONG_SI',
    militaryIdNumber: 'QN-004',
    residentialAddress: 'Nam Dinh',
    distanceToUnit: 110,
    enlistmentDate: '2017-11-20',
    yearsOfService: 9,
    totalLeaveDays: 12,
    usedLeaveDays: 4,
  },
  {
    fullName: 'Đỗ Văn E',
    unitCode: '001.001.002',
    rankCode: 'BINH_NHI',
    militaryIdNumber: 'QN-005',
    residentialAddress: 'Hưng Yên',
    distanceToUnit: 33,
    enlistmentDate: '2021-05-22',
    yearsOfService: 5,
    totalLeaveDays: 10,
    usedLeaveDays: 2,
  },
];

const pickPermissions = (
  allPermissionNames: string[],
  prefixes: string[],
): string[] => {
  return allPermissionNames.filter((name) =>
    prefixes.some((prefix) => name.startsWith(prefix)),
  );
};

async function ensurePermissions(
  permissionRepo: ReturnType<typeof AppDataSource.getRepository<Permission>>,
): Promise<Permission[]> {
  const permissionsData = await fs.readFile(
    path.join(__dirname, 'permissions.json'),
    'utf-8',
  );
  const permissions = JSON.parse(permissionsData) as PermissionSeedItem[];

  if (!Array.isArray(permissions) || permissions.length === 0) {
    throw new Error('permissions.json phải là mảng và không được rỗng');
  }

  const dedupedByName = new Map<string, PermissionSeedItem>();
  for (const item of permissions) {
    if (!item?.name || typeof item.name !== 'string') {
      throw new Error('permissions.json chứa permission không hợp lệ');
    }
    dedupedByName.set(item.name.trim(), {
      name: item.name.trim(),
      description: item.description?.trim(),
    });
  }

  const finalPermissions = [...dedupedByName.values()];

  for (const perm of finalPermissions) {
    const exists = await permissionRepo.findOneBy({ name: perm.name });
    if (!exists) {
      await permissionRepo.save(
        permissionRepo.create({
          name: perm.name,
          description: perm.description,
        }),
      );
      continue;
    }

    if ((exists.description || '') !== (perm.description || '')) {
      exists.description = perm.description;
      await permissionRepo.save(exists);
    }
  }

  console.log(`✅ Seeded permissions: ${finalPermissions.length}`);
  return permissionRepo.find();
}

async function ensureRole(
  roleRepo: ReturnType<typeof AppDataSource.getRepository<Role>>,
  name: string,
  description: string,
): Promise<Role> {
  let role = await roleRepo.findOneBy({ name });
  if (!role) {
    role = await roleRepo.save(roleRepo.create({ name, description }));
    return role;
  }

  if ((role.description || '') !== description) {
    role.description = description;
    role = await roleRepo.save(role);
  }

  return role;
}

async function syncRolePermissions(
  rolePermissionRepo: ReturnType<typeof AppDataSource.getRepository<RolePermission>>,
  role: Role,
  targetPermissions: Permission[],
) {
  const existing = await rolePermissionRepo.find({
    where: { role: { id: role.id } },
    relations: ['permission', 'role'],
  });

  const existingPermissionIds = new Set(existing.map((rp) => rp.permission.id));
  const targetPermissionIds = new Set(targetPermissions.map((p) => p.id));

  const toCreate = targetPermissions.filter((p) => !existingPermissionIds.has(p.id));
  if (toCreate.length > 0) {
    await rolePermissionRepo.save(
      toCreate.map((permission) => rolePermissionRepo.create({ role, permission })),
    );
  }

  const toDeleteIds = existing
    .filter((rp) => !targetPermissionIds.has(rp.permission.id))
    .map((rp) => rp.id);

  if (toDeleteIds.length > 0) {
    await rolePermissionRepo.delete(toDeleteIds);
  }

  console.log(
    `✅ Synced permissions for role ${role.name}: ${targetPermissions.length}`,
  );
}

async function ensureUserWithRole(
  userRepo: ReturnType<typeof AppDataSource.getRepository<User>>,
  userRoleRepo: ReturnType<typeof AppDataSource.getRepository<UserRole>>,
  userSeed: UserSeedConfig,
  role: Role,
  defaultUserUnitId?: string,
) {
  let user = await userRepo.findOneBy({ email: userSeed.email });

  if (!user) {
    const hashedPassword = await bcrypt.hash(userSeed.password, 10);
    user = await userRepo.save(
      userRepo.create({
        email: userSeed.email,
        password: hashedPassword,
        firstName: userSeed.firstName,
        lastName: userSeed.lastName,
        unitId: role.name === 'USER' ? defaultUserUnitId : null,
      }),
    );
    console.log(`✅ Seeded user: ${userSeed.email}`);
  } else {
    let shouldUpdate = false;
    if (!user.firstName && userSeed.firstName) {
      user.firstName = userSeed.firstName;
      shouldUpdate = true;
    }
    if (!user.lastName && userSeed.lastName) {
      user.lastName = userSeed.lastName;
      shouldUpdate = true;
    }
    if (role.name === 'USER' && !user.unitId && defaultUserUnitId) {
      user.unitId = defaultUserUnitId;
      shouldUpdate = true;
    }
    if (shouldUpdate) {
      await userRepo.save(user);
    }
    console.log(`ℹ️ User already exists: ${userSeed.email}`);
  }

  const existingUserRole = await userRoleRepo.findOne({
    where: { userId: user.id, roleId: role.id },
  });

  if (!existingUserRole) {
    await userRoleRepo.save(
      userRoleRepo.create({
        user,
        role,
        userId: user.id,
        roleId: role.id,
      }),
    );
    console.log(`✅ Assigned role ${role.name} to ${user.email}`);
  }
}

async function validateSeedResult(
  roleRepo: ReturnType<typeof AppDataSource.getRepository<Role>>,
  userRepo: ReturnType<typeof AppDataSource.getRepository<User>>,
  requiredRoleNames: string[],
  defaultUsers: UserSeedConfig[],
) {
  const roles = await roleRepo.find();
  const existingRoleNames = new Set(roles.map((r) => r.name));
  const missingRoles = requiredRoleNames.filter(
    (roleName) => !existingRoleNames.has(roleName),
  );

  if (missingRoles.length > 0) {
    throw new Error(`Seed khong day du role: ${missingRoles.join(', ')}`);
  }

  const users = await userRepo.find({
    where: defaultUsers.map((u) => ({ email: u.email })),
  });
  const existingEmails = new Set(users.map((u) => u.email));
  const missingUsers = defaultUsers
    .map((u) => u.email)
    .filter((email) => !existingEmails.has(email));

  if (missingUsers.length > 0) {
    throw new Error(`Seed khong day du tai khoan mac dinh: ${missingUsers.join(', ')}`);
  }

  console.log('✅ Verified required roles and default users');
}

async function ensureDefaultRootUnit(
  unitRepo: ReturnType<typeof AppDataSource.getRepository<Unit>>,
): Promise<Unit> {
  let rootUnit = await unitRepo.findOne({ where: { code: '001' } });

  if (!rootUnit) {
    rootUnit = await unitRepo.save(
      unitRepo.create({
        code: '001',
        name: 'Đơn vị gốc',
        parentId: null,
        level: 1,
        commander: 'Mặc định',
        notes: 'Đơn vị được tạo tự động từ seed',
      }),
    );
    console.log('✅ Seeded default root unit: 001');
  }

  return rootUnit;
}

async function ensureUnitTree(
  unitRepo: ReturnType<typeof AppDataSource.getRepository<Unit>>,
  unitTypeRepo: ReturnType<typeof AppDataSource.getRepository<UnitType>>,
  rootUnit: Unit,
): Promise<Map<string, Unit>> {
  const unitTypes = await unitTypeRepo.find();
  const unitTypeByCode = new Map(unitTypes.map((item) => [item.code, item]));

  const unitByCode = new Map<string, Unit>();
  unitByCode.set(rootUnit.code, rootUnit);

  for (const item of DEFAULT_UNIT_TREE) {
    const parentUnit =
      unitByCode.get(item.parentCode) ||
      (await unitRepo.findOne({ where: { code: item.parentCode } }));
    if (!parentUnit) {
      throw new Error(`Không tìm thấy đơn vị cha ${item.parentCode}`);
    }

    const unitType = item.unitTypeCode
      ? unitTypeByCode.get(item.unitTypeCode)
      : undefined;

    let unit = await unitRepo.findOne({ where: { code: item.code } });
    if (!unit) {
      unit = await unitRepo.save(
        unitRepo.create({
          code: item.code,
          name: item.name,
          parentId: parentUnit.id,
          level: Number(parentUnit.level || 1) + 1,
          commander: item.commander,
          notes: item.notes,
          unitTypeId: unitType?.id,
        }),
      );
    } else {
      unit.name = item.name;
      unit.parentId = parentUnit.id;
      unit.level = Number(parentUnit.level || 1) + 1;
      unit.commander = item.commander as any;
      unit.notes = item.notes as any;
      unit.unitTypeId = unitType?.id;
      unit = await unitRepo.save(unit);
    }

    unitByCode.set(item.code, unit);
  }

  return unitByCode;
}

async function ensureUnitScopedUsers(
  userRepo: ReturnType<typeof AppDataSource.getRepository<User>>,
  userRoleRepo: ReturnType<typeof AppDataSource.getRepository<UserRole>>,
  rolesByName: Map<string, Role>,
  unitsByCode: Map<string, Unit>,
) {
  for (const config of DEFAULT_UNIT_ACCOUNTS) {
    const role = rolesByName.get(config.roleName);
    if (!role) {
      throw new Error(`Không tìm thấy role ${config.roleName}`);
    }

    const unit = unitsByCode.get(config.unitCode);
    if (!unit) {
      throw new Error(`Không tìm thấy đơn vị ${config.unitCode} cho tài khoản ${config.email}`);
    }

    await ensureUserWithRole(
      userRepo,
      userRoleRepo,
      {
        email: config.email,
        password: config.password,
        roleName: config.roleName,
        firstName: config.firstName,
        lastName: config.lastName,
      },
      role,
      unit.id,
    );
  }
}

async function ensureSoldiers(
  soldierRepo: ReturnType<typeof AppDataSource.getRepository<Soldier>>,
  rankRepo: ReturnType<typeof AppDataSource.getRepository<Rank>>,
  unitsByCode: Map<string, Unit>,
) {
  const ranks = await rankRepo.find({ relations: ['rankGroup'] });
  const rankByCode = new Map(ranks.map((item) => [item.code, item]));

  for (const item of DEFAULT_SOLDIERS) {
    const unit = unitsByCode.get(item.unitCode);
    if (!unit) {
      throw new Error(`Không tìm thấy đơn vị ${item.unitCode} cho quân nhân ${item.fullName}`);
    }

    const rank = item.rankCode ? rankByCode.get(item.rankCode) : undefined;
    if (item.rankCode && !rank) {
      throw new Error(`Không tìm thấy cấp bậc ${item.rankCode} cho quân nhân ${item.fullName}`);
    }

    let soldier = item.militaryIdNumber
      ? await soldierRepo.findOne({ where: { militaryIdNumber: item.militaryIdNumber } })
      : null;

    if (!soldier) {
      soldier = await soldierRepo.findOne({
        where: { fullName: item.fullName, unitId: unit.id },
      });
    }

    const yearsOfService = item.yearsOfService ?? 0;
    const rankGroupCode = rank?.rankGroup?.code ?? null;
    const computedLeaveDays = rankGroupCode
      ? calculateLeaveDays(rankGroupCode, yearsOfService, item.distanceToUnit)
      : (item.totalLeaveDays ?? 0);

    const payload = {
      fullName: item.fullName,
      unitId: unit.id,
      rankId: rank?.id,
      militaryIdNumber: item.militaryIdNumber,
      residentialAddress: item.residentialAddress,
      distanceToUnit: item.distanceToUnit,
      enlistmentDate: item.enlistmentDate ? new Date(item.enlistmentDate) : undefined,
      yearsOfService,
      totalLeaveDays: computedLeaveDays,
      usedLeaveDays: item.usedLeaveDays ?? 0,
      notes: item.notes,
    };

    if (!soldier) {
      await soldierRepo.save(soldierRepo.create(payload));
      continue;
    }

    Object.assign(soldier, payload);
    await soldierRepo.save(soldier);
  }

  console.log(`✅ Seeded soldiers: ${DEFAULT_SOLDIERS.length}`);
}

async function ensureCatalogItems<T extends { code: string; name: string }>(
  repo: ReturnType<typeof AppDataSource.getRepository<T>>,
  items: T[],
) {
  for (const item of items) {
    const existing = await repo.findOne({ where: { code: item.code } as any });
    if (!existing) {
      await repo.save(repo.create(item));
      continue;
    }

    Object.assign(existing, item);
    await repo.save(existing);
  }
}

async function ensureRanks(
  rankRepo: ReturnType<typeof AppDataSource.getRepository<Rank>>,
  rankGroupRepo: ReturnType<typeof AppDataSource.getRepository<RankGroup>>,
  items: RankSeedConfig[],
) {
  const rankGroups = await rankGroupRepo.find();
  const rankGroupByCode = new Map(rankGroups.map((item) => [item.code, item]));

  for (const item of items) {
    const rankGroup = rankGroupByCode.get(item.rankGroupCode);
    if (!rankGroup) {
      throw new Error(`Không tìm thấy nhóm cấp bậc ${item.rankGroupCode}`);
    }

    const existing = await rankRepo.findOne({ where: { code: item.code } });
    const payload = {
      code: item.code,
      name: item.name,
      description: item.description,
      orderIndex: item.orderIndex,
      rankGroupId: rankGroup.id,
    };

    if (!existing) {
      await rankRepo.save(rankRepo.create(payload));
      continue;
    }

    Object.assign(existing, payload);
    await rankRepo.save(existing);
  }
}

async function ensureLeaveTypes(
  leaveTypeRepo: ReturnType<typeof AppDataSource.getRepository<LeaveType>>,
) {
  for (const item of DEFAULT_LEAVE_TYPES) {
    const existing = await leaveTypeRepo.findOne({ where: { code: item.code } });
    if (!existing) {
      await leaveTypeRepo.save(leaveTypeRepo.create(item));
      continue;
    }

    Object.assign(existing, item);
    await leaveTypeRepo.save(existing);
  }
}

async function ensureDefaultLeaveBalances(
  leaveTypeRepo: ReturnType<typeof AppDataSource.getRepository<LeaveType>>,
  leaveBalanceRepo: ReturnType<typeof AppDataSource.getRepository<LeaveBalance>>,
  userRepo: ReturnType<typeof AppDataSource.getRepository<User>>,
) {
  const currentYear = new Date().getFullYear();
  const leaveTypes = await leaveTypeRepo.find();
  const users = await userRepo.find();

  for (const user of users) {
    for (const leaveType of leaveTypes) {
      const exists = await leaveBalanceRepo.findOne({
        where: { userId: user.id, leaveTypeId: leaveType.id, year: currentYear },
      });
      if (exists) {
        continue;
      }

      await leaveBalanceRepo.save(
        leaveBalanceRepo.create({
          userId: user.id,
          leaveTypeId: leaveType.id,
          year: currentYear,
          totalDays: Number(leaveType.defaultDays ?? 0),
          usedDays: 0,
        }),
      );
    }
  }
}

async function seed() {
  await AppDataSource.initialize();

  const permissionRepo = AppDataSource.getRepository(Permission);
  const roleRepo = AppDataSource.getRepository(Role);
  const rolePermissionRepo = AppDataSource.getRepository(RolePermission);
  const userRepo = AppDataSource.getRepository(User);
  const userRoleRepo = AppDataSource.getRepository(UserRole);
  const unitRepo = AppDataSource.getRepository(Unit);
  const rankRepo = AppDataSource.getRepository(Rank);
  const rankGroupRepo = AppDataSource.getRepository(RankGroup);
  const unitTypeRepo = AppDataSource.getRepository(UnitType);
  const leaveTypeRepo = AppDataSource.getRepository(LeaveType);
  const leaveBalanceRepo = AppDataSource.getRepository(LeaveBalance);
  const soldierRepo = AppDataSource.getRepository(Soldier);

  await ensureCatalogItems(rankGroupRepo as any, DEFAULT_RANK_GROUPS as any);
  await ensureRanks(rankRepo, rankGroupRepo, DEFAULT_RANKS);
  await ensureCatalogItems(unitTypeRepo as any, DEFAULT_UNIT_TYPES as any);
  await ensureLeaveTypes(leaveTypeRepo);

  const allPermissions = await ensurePermissions(permissionRepo);
  const allPermissionNames = allPermissions.map((p) => p.name);

  const adminPermissionNames = pickPermissions(allPermissionNames, [
    'CREATE_USER',
    'VIEW_USER',
    'UPDATE_USER',
    'DELETE_USER',
    'BLOCK_USER',
    'ASSIGN_ROLE',
    'UPLOAD_AVATAR',
    'CREATE_UNIT',
    'VIEW_UNIT',
    'UPDATE_UNIT',
    'DELETE_UNIT',
    'CREATE_UNIT_TYPE',
    'VIEW_UNIT_TYPE',
    'UPDATE_UNIT_TYPE',
    'DELETE_UNIT_TYPE',
    'CREATE_RANK',
    'VIEW_RANK',
    'UPDATE_RANK',
    'DELETE_RANK',
    'CREATE_LEAVE_TYPE',
    'VIEW_LEAVE_TYPE',
    'UPDATE_LEAVE_TYPE',
    'DELETE_LEAVE_TYPE',
    'CREATE_LEAVE_REQUEST',
    'VIEW_LEAVE_REQUEST',
    'UPDATE_LEAVE_REQUEST',
    'DELETE_LEAVE_REQUEST',
    'APPROVE_LEAVE_REQUEST',
    'VIEW_LEAVE_BALANCE',
    'MANAGE_LEAVE_BALANCE',
  ]);

  const userPermissionNames = pickPermissions(allPermissionNames, [
    'VIEW_LEAVE_REQUEST',
    'CREATE_LEAVE_REQUEST',
    'VIEW_LEAVE_BALANCE',
    'UPLOAD_AVATAR',
  ]);

  const roleConfigs: RoleSeedConfig[] = [
    {
      name: 'SUPER_ADMIN',
      description: 'Toàn quyền hệ thống',
      permissionNames: allPermissionNames,
    },
    {
      name: 'ADMIN',
      description: 'Quản trị vận hành',
      permissionNames: adminPermissionNames,
    },
    {
      name: 'USER',
      description: 'Người dùng cơ bản',
      permissionNames: userPermissionNames,
    },
  ];

  const rolesByName = new Map<string, Role>();
  for (const roleConfig of roleConfigs) {
    const role = await ensureRole(roleRepo, roleConfig.name, roleConfig.description);
    rolesByName.set(roleConfig.name, role);

    const targetPermissions = allPermissions.filter((permission) =>
      roleConfig.permissionNames.includes(permission.name),
    );
    await syncRolePermissions(rolePermissionRepo, role, targetPermissions);
  }

  console.log(`✅ Seeded roles: ${roleConfigs.map((r) => r.name).join(', ')}`);

  const defaultRootUnit = await ensureDefaultRootUnit(unitRepo);
  const unitsByCode = await ensureUnitTree(unitRepo, unitTypeRepo, defaultRootUnit);

  for (const userSeed of DEFAULT_USERS) {
    const role = rolesByName.get(userSeed.roleName);
    if (!role) {
      throw new Error(`Không tìm thấy role ${userSeed.roleName} để gán user seed`);
    }
    await ensureUserWithRole(
      userRepo,
      userRoleRepo,
      userSeed,
      role,
      defaultRootUnit.id,
    );
  }

  await ensureUnitScopedUsers(userRepo, userRoleRepo, rolesByName, unitsByCode);

  await ensureSoldiers(soldierRepo, rankRepo, unitsByCode);

  await validateSeedResult(
    roleRepo,
    userRepo,
    roleConfigs.map((r) => r.name),
    DEFAULT_USERS,
  );

  await ensureDefaultLeaveBalances(leaveTypeRepo, leaveBalanceRepo, userRepo);

  await AppDataSource.destroy();
}

seed().catch((error) => {
  console.error('❌ Seeding failed:', error);
  process.exit(1);
});
