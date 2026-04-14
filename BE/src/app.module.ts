import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AppController } from './app.controller';
import { AppService } from './app.service';

import { JwtAuthGuard } from './auth/passport/jwt-auth.guard';
import { RolesGuard } from './guard/roles.guard';
import { PermissionsGuard } from './guard/permissions.guard';

import { AuthModule } from './auth/auth.module';
import { UsersModule } from './module/users/users.module';
import { RolesModule } from './module/roles/roles.module';
import { PermissionsModule } from './module/permissions/permissions.module';
import { BlacklistModule } from './log/blacklist/blacklist.module';

import { CronCleanBlacklistService } from './log/blacklist/cron-clean-blacklist.service';
import { UnitsModule } from './module/units/units.module';
import { RanksModule } from './module/ranks/ranks.module';
import { RankGroupsModule } from './module/rank-groups/rank-groups.module';
import { LeaveTypesModule } from './module/leave-types/leave-types.module';
import { UnitTypesModule } from './module/unit-types/unit-types.module';
import { LeavesModule } from './module/leaves/leaves.module';
import { SoldiersModule } from './module/soldiers/soldiers.module';
import { SystemDataModule } from './module/system-data/system-data.module';
import { DutyPeriodsModule } from './module/duty-periods/duty-periods.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // ⚙️ Kết nối Database qua TypeORM
    TypeOrmModule.forRoot({
      type: (process.env.DB_TYPE || 'mysql') as any,
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '3306', 10),
      username: process.env.DB_USERNAME || 'root',
      password: process.env.DB_PASSWORD || '123456',
      database: process.env.DB_NAME || 'ql_trang_bi',
      autoLoadEntities: true,
      synchronize: process.env.DB_SYNCHRONIZE === 'true',
    }),

    ThrottlerModule.forRoot({
      throttlers: [
        {
          ttl: 6000, // Thời gian tính toán (giây)
          limit: 10, // Giới hạn số request
        },
      ],
    }),

    ScheduleModule.forRoot(),

    // Các module ứng dụng
    AuthModule,
    UsersModule,
    RolesModule,
    PermissionsModule,
    BlacklistModule,

    // Modules nghiệp vụ
    UnitsModule,
    RanksModule,
    RankGroupsModule,
    LeaveTypesModule,
    UnitTypesModule,
    LeavesModule,
    SoldiersModule,
    SystemDataModule,
    DutyPeriodsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    CronCleanBlacklistService,

    // 🛡️ Global Guards thứ tự: JwtAuth → Roles → Permissions → Throttling
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
