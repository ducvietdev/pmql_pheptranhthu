import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UnitType } from 'src/entity/unit-type.entity';
import { Rank } from 'src/entity/rank.entity';
import { LeaveType } from 'src/entity/leave-type.entity';
import { Unit } from 'src/entity/unit.entity';
import { Soldier } from 'src/entity/soldier.entity';
import { User } from 'src/entity/user.entity';
import { Role } from 'src/entity/role.entity';
import { UserRole } from 'src/entity/user-role.entity';
import { SystemDataController } from './system-data.controller';
import { SystemDataService } from './system-data.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      UnitType,
      Rank,
      LeaveType,
      Unit,
      Soldier,
      User,
      Role,
      UserRole,
    ]),
  ],
  controllers: [SystemDataController],
  providers: [SystemDataService],
})
export class SystemDataModule {}
