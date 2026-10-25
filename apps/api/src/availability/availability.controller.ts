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
import { ManagerGuard } from '../auth/auth.controller';
import { AvailabilityService } from './availability.service';
import { AvailabilityConfigurationDto, AvailabilityQueryDto } from './dto/availability.dto';
import {
  AvailabilityConfigurationApi,
  AvailabilityPolicyApi,
  AvailabilitySlotsApi,
  ManagementAvailabilityApi,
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
  policy() {
    return this.availability.policy();
  }

  @Get('slots')
  @AvailabilitySlotsApi()
  @UsePipes(AvailabilityValidationPipe)
  slots(@Query() query: AvailabilityQueryDto) {
    return this.availability.slots(query);
  }
}

@ManagementAvailabilityApi()
@Controller('management/availability')
@UseGuards(ManagerGuard)
@UsePipes(AvailabilityValidationPipe)
export class AvailabilityManagementController {
  constructor(private readonly availability: AvailabilityService) {}

  @Get('professionals/:professionalId')
  @AvailabilityConfigurationApi()
  configuration(@Param('professionalId', new ParseUUIDPipe()) professionalId: string) {
    return this.availability.configuration(professionalId);
  }

  @Put('professionals/:professionalId')
  @UpdateAvailabilityConfigurationApi()
  updateConfiguration(
    @Param('professionalId', new ParseUUIDPipe()) professionalId: string,
    @Body() data: AvailabilityConfigurationDto,
  ) {
    return this.availability.updateConfiguration(professionalId, data);
  }
}
