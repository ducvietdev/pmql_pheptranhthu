import { AppDataSource } from '../data-source';
import { UserRole } from '../entity/user-role.entity';
import { RolePermission } from '../entity/role-permission.entity';
import { Unit } from '../entity/unit.entity';
import { User } from '../entity/user.entity';
import { Role } from '../entity/role.entity';
import { Permission } from '../entity/permission.entity';
import { Blacklist } from '../entity/blacklist.entity';
import { LeaveRequest } from '../entity/leave-request.entity';
import { LeaveBalance } from '../entity/leave-balance.entity';
import { Rank } from '../entity/rank.entity';
import { LeaveType } from '../entity/leave-type.entity';
import { UnitType } from '../entity/unit-type.entity';

/**
 * Clear all data from database in proper order
 * Respect foreign key constraints by deleting dependent tables first
 */
async function clear() {
  await AppDataSource.initialize();

  console.log('🧹 Starting data cleanup...\n');

  try {
    // Disable foreign key checks temporarily (if needed)
    // await AppDataSource.query('SET FOREIGN_KEY_CHECKS = 0');

    // 1. Delete dependent tables first (those with foreign keys)
    const tables: Array<{ name: string; repo: any }> = [
      { name: 'UserRole', repo: AppDataSource.getRepository(UserRole) },
      { name: 'RolePermission', repo: AppDataSource.getRepository(RolePermission) },
      { name: 'LeaveRequest', repo: AppDataSource.getRepository(LeaveRequest) },
      { name: 'LeaveBalance', repo: AppDataSource.getRepository(LeaveBalance) },
      { name: 'Unit', repo: AppDataSource.getRepository(Unit) },
      { name: 'Blacklist', repo: AppDataSource.getRepository(Blacklist) },
      { name: 'User', repo: AppDataSource.getRepository(User) },
      { name: 'Role', repo: AppDataSource.getRepository(Role) },
      { name: 'Permission', repo: AppDataSource.getRepository(Permission) },
      { name: 'Rank', repo: AppDataSource.getRepository(Rank) },
      { name: 'LeaveType', repo: AppDataSource.getRepository(LeaveType) },
      { name: 'UnitType', repo: AppDataSource.getRepository(UnitType) },
    ];

    for (const table of tables) {
      const count = await table.repo.count();
      if (count > 0) {
        await (table.repo as any).createQueryBuilder().delete().execute();
        console.log(`✅ Deleted all records from ${table.name} (${count} records removed)`);
      } else {
        console.log(`ℹ️ ${table.name} is already empty`);
      }
    }

    // Re-enable foreign key checks
    // await AppDataSource.query('SET FOREIGN_KEY_CHECKS = 1');

    console.log('\n✅ All data cleared successfully!');
  } catch (error) {
    console.error('❌ Clear operation failed:', error);
    process.exit(1);
  } finally {
    await AppDataSource.destroy();
  }
}

clear();
