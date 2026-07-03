import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DutyPeriod } from '../../entity/duty-period.entity';
import { DutyReport } from '../../entity/duty-report.entity';
import { DutyAssignment } from '../../entity/duty-assignment.entity';
import { UnitDutySchedule } from '../../entity/unit-duty-schedule.entity';
import { Unit } from '../../entity/unit.entity';
import { Soldier } from '../../entity/soldier.entity';
import { User } from '../../entity/user.entity';
import { DutyPeriodsService } from './duty-periods.service';
import { DutyPeriodsController } from './duty-periods.controller';

import { UnitsModule } from '../units/units.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([DutyPeriod, DutyReport, DutyAssignment, UnitDutySchedule, Unit, Soldier, User]),
    UnitsModule,
  ],
  controllers: [DutyPeriodsController],
  providers: [DutyPeriodsService],
  exports: [DutyPeriodsService],
})
export class DutyPeriodsModule {}
