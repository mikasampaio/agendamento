import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { CurrentManagerId, ManagerGuard } from '../auth/auth.controller';
import { UnitIdQuery } from '../units/unit-query';
import { AvailabilityService } from './availability.service';
import { AvailabilityConfigurationDto, AvailabilityQueryDto } from './dto/availability.dto';
import {
  AvailabilityConfigurationApi,
  AvailabilityPolicyApi,
  AvailabilityScheduleApi,
  AvailabilitySlotsApi,
  ManagementAvailabilityApi,
  ManagementSlotsApi,
  PublicAvailabilityApi,
  UpdateAvailabilityConfigurationApi,
} from './http/availability.openapi';
import { AvailabilityValidationPipe } from './http/availability-validation.pipe';

@PublicAvailabilityApi()
@Controller('availability')
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  @Get('policy')
  @AvailabilityPolicyApi()
  policy(@UnitIdQuery() unitId: number) {
    return this.availability.policy(unitId);
  }

  @Get('slots')
  @AvailabilitySlotsApi()
  @UsePipes(AvailabilityValidationPipe)
  slots(@Query() query: AvailabilityQueryDto) {
    return this.availability.slots(query);
  }

  @Get('professionals/:professionalId/schedule')
  @AvailabilityScheduleApi()
  schedule(@Param('professionalId', new ParseUUIDPipe()) professionalId: string) {
    return this.availability.schedule(professionalId);
  }
}

@ManagementAvailabilityApi()
@Controller('management/availability')
@UseGuards(ManagerGuard)
@UsePipes(AvailabilityValidationPipe)
export class AvailabilityManagementController {
  constructor(private readonly availability: AvailabilityService) {}

  @Get('slots')
  @ManagementSlotsApi()
  slots(@CurrentManagerId() managerId: string, @Query() query: AvailabilityQueryDto) {
    return this.availability.managementSlots(managerId, query);
  }

  @Get('professionals/:professionalId')
  @AvailabilityConfigurationApi()
  configuration(
    @CurrentManagerId() managerId: string,
    @Param('professionalId', new ParseUUIDPipe()) professionalId: string,
  ) {
    return this.availability.configuration(managerId, professionalId);
  }

  @Put('professionals/:professionalId')
  @UpdateAvailabilityConfigurationApi()
  updateConfiguration(
    @CurrentManagerId() managerId: string,
    @Param('professionalId', new ParseUUIDPipe()) professionalId: string,
    @Body() data: AvailabilityConfigurationDto,
  ) {
    return this.availability.updateConfiguration(managerId, professionalId, data);
  }
}
