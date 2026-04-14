import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User } from 'src/entity/user.entity';
import { Role } from 'src/entity/role.entity';
import { UserRole } from 'src/entity/user-role.entity';
import { Unit } from 'src/entity/unit.entity';
import { AuthModule } from 'src/auth/auth.module';
import { Rank } from 'src/entity/rank.entity';
import { LeaveBalance } from 'src/entity/leave-balance.entity';
import { LeaveType } from 'src/entity/leave-type.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Role, UserRole, Unit, Rank, LeaveBalance, LeaveType]),
    AuthModule,
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
