import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AvailabilityModule } from '../availability/availability.module';
import { DatabaseModule } from '../database.module';
import { UnitsModule } from '../units/units.module';
import {
  AppointmentsController,
  AppointmentsManagementController,
} from './appointments.controller';
import { AppointmentsService } from './appointments.service';
import { ClientGuard } from './http/current-client';

@Module({
  imports: [AuthModule, AvailabilityModule, DatabaseModule, UnitsModule],
  controllers: [AppointmentsController, AppointmentsManagementController],
  providers: [AppointmentsService, ClientGuard],
})
export class AppointmentsModule {}
