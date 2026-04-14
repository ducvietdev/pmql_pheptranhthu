import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UnitType } from '../../entity/unit-type.entity';
import { UnitTypesService } from './unit-types.service';
import { UnitTypesController } from './unit-types.controller';

@Module({
  imports: [TypeOrmModule.forFeature([UnitType])],
  controllers: [UnitTypesController],
  providers: [UnitTypesService],
  exports: [UnitTypesService],
})
export class UnitTypesModule {}
