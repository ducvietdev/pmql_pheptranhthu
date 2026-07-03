import { AppDataSource } from '../data-source';
import { LeaveRequest } from '../entity/leave-request.entity';
import { Unit } from '../entity/unit.entity';
import { Soldier } from '../entity/soldier.entity';

async function check() {
  await AppDataSource.initialize();
  console.log('Database initialized.');

  const soldierRepo = AppDataSource.getRepository(Soldier);
  const soldiers = await soldierRepo.find({
    relations: ['unit'],
  });

  console.log('=== SOLDIERS & UNITS ===');
  soldiers.forEach(s => {
    console.log(`Soldier: ${s.fullName}, Unit Name: ${s.unit?.name}, Level: ${s.unit?.level}, ParentId: ${s.unit?.parentId}`);
  });

  await AppDataSource.destroy();
}

check().catch(console.error);
