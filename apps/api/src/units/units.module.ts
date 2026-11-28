import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database.module';
import { UnitAccess } from './unit-access';
import { ManagerAccountsController, UnitsController } from './units.controller';
import { UnitsService } from './units.service';

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [UnitsController, ManagerAccountsController],
  providers: [UnitAccess, UnitsService],
  exports: [UnitAccess],
})
export class UnitsModule {}
