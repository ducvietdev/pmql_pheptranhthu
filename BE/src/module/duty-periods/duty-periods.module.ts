import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DutyPeriod } from '../../entity/duty-period.entity';
import { DutyReport } from '../../entity/duty-report.entity';
import { DutyAssignment } from '../../entity/duty-assignment.entity';
import { Unit } from '../../entity/unit.entity';
import { Soldier } from '../../entity/soldier.entity';
import { DutyPeriodsService } from './duty-periods.service';
import { DutyPeriodsController } from './duty-periods.controller';

@Module({
  imports: [TypeOrmModule.forFeature([DutyPeriod, DutyReport, DutyAssignment, Unit, Soldier])],
  controllers: [DutyPeriodsController],
  providers: [DutyPeriodsService],
  exports: [DutyPeriodsService],
})
export class DutyPeriodsModule {}
