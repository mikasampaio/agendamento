import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AvailabilityModule } from '../availability/availability.module';
import { DatabaseModule } from '../database.module';
import { UnitsModule } from '../units/units.module';
import { CatalogController, CatalogManagementController } from './catalog.controller';
import { CatalogService } from './catalog.service';

@Module({
  imports: [AuthModule, DatabaseModule, AvailabilityModule, UnitsModule],
  controllers: [CatalogController, CatalogManagementController],
  providers: [CatalogService],
})
export class CatalogModule {}
