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
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { z } from 'zod';
import { ManagerGuard } from '../auth/auth.controller';
import { AUTH_SCHEMES } from '../auth/http/session-cookies';
import { AvailabilityService } from './availability.service';
import { AvailabilityConfigurationDto, AvailabilityQueryDto } from './dto/availability.dto';
import {
  AvailabilityBody,
  AvailabilityResponse,
  configurationResponse,
  conflictResponse,
  policyResponse,
  slotsResponse,
} from './http/availability.openapi';
import { AvailabilityValidationPipe } from './http/availability-validation.pipe';

@ApiTags('Disponibilidade pública')
@ApiBadRequestResponse({ description: 'Data ou parâmetros inválidos.' })
@ApiNotFoundResponse({ description: 'Serviço ou profissional indisponível.' })
@Controller('availability')
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  @Get('policy')
  @AvailabilityResponse(policyResponse)
  policy() {
    return this.availability.policy();
  }

  @Get('slots')
  @ApiQuery({ name: 'serviceId', type: String, format: 'uuid' })
  @ApiQuery({ name: 'professionalId', type: String, format: 'uuid' })
  @ApiQuery({ name: 'date', type: String, format: 'date' })
  @AvailabilityResponse(slotsResponse)
  @UsePipes(AvailabilityValidationPipe)
  slots(@Query() query: AvailabilityQueryDto) {
    return this.availability.slots(query);
  }
}

@ApiTags('Gestão da disponibilidade')
@ApiCookieAuth(AUTH_SCHEMES.access)
@ApiBearerAuth(AUTH_SCHEMES.mobile)
@ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' })
@ApiForbiddenResponse({ description: 'Acesso exclusivo do gestor ou origem não permitida.' })
@ApiBadRequestResponse({ description: 'Datas ou intervalos inválidos ou sobrepostos.' })
@ApiNotFoundResponse({ description: 'Profissional não encontrado.' })
@Controller('management/availability')
@UseGuards(ManagerGuard)
@UsePipes(AvailabilityValidationPipe)
export class AvailabilityManagementController {
  constructor(private readonly availability: AvailabilityService) {}

  @Get('professionals/:professionalId')
  @AvailabilityResponse(configurationResponse)
  configuration(@Param('professionalId', new ParseUUIDPipe()) professionalId: string) {
    return this.availability.configuration(professionalId);
  }

  @Put('professionals/:professionalId')
  @AvailabilityBody()
  @AvailabilityResponse(configurationResponse)
  @ApiConflictResponse({
    description: 'A configuração conflita com reservas futuras.',
    schema: z.toJSONSchema(conflictResponse, { target: 'openapi-3.0' }) as SchemaObject,
  })
  updateConfiguration(
    @Param('professionalId', new ParseUUIDPipe()) professionalId: string,
    @Body() data: AvailabilityConfigurationDto,
  ) {
    return this.availability.updateConfiguration(professionalId, data);
  }
}
