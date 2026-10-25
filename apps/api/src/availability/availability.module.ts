import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DatabaseModule } from '../database.module';
import {
  AvailabilityController,
  AvailabilityManagementController,
} from './availability.controller';
import { AvailabilityService } from './availability.service';
import { AvailabilityClock } from './availability-clock';

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [AvailabilityController, AvailabilityManagementController],
  providers: [AvailabilityClock, AvailabilityService],
  exports: [AvailabilityClock, AvailabilityService],
})
export class AvailabilityModule {}
