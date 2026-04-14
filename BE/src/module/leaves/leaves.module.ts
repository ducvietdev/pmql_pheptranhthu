import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LeaveRequest } from '../../entity/leave-request.entity';
import { LeaveBalance } from '../../entity/leave-balance.entity';
import { User } from '../../entity/user.entity';
import { Unit } from '../../entity/unit.entity';
import { LeaveType } from '../../entity/leave-type.entity';
import { Soldier } from '../../entity/soldier.entity';
import { LeavesService } from './leaves.service';
import { LeavesController } from './leaves.controller';

@Module({
  imports: [TypeOrmModule.forFeature([LeaveRequest, LeaveBalance, User, Unit, LeaveType, Soldier])],
  controllers: [LeavesController],
  providers: [LeavesService],
  exports: [LeavesService],
})
export class LeavesModule {}
