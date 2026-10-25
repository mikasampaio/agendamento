import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import { ManagerGuard } from '../auth/auth.controller';
import { AppointmentsService } from './appointments.service';
import {
  AppointmentListQueryDto,
  CreateAppointmentDto,
  ManagementAgendaQueryDto,
} from './dto/appointment.dto';
import { AppointmentValidationPipe } from './http/appointment-validation.pipe';
import {
  AppointmentAttemptApi,
  AppointmentDetailApi,
  ClientAppointmentsApi,
  CreateAppointmentApi,
  DailyAgendaApi,
  ListAppointmentsApi,
  ManagementAppointmentDetailApi,
  ManagementAppointmentsApi,
} from './http/appointments.openapi';
import { ClientGuard, CurrentClientId } from './http/current-client';
import { IdempotencyKey, IdempotencyKeyPipe } from './http/idempotency-key.pipe';

@ClientAppointmentsApi()
@Controller('appointments')
@UseGuards(ClientGuard)
@UsePipes(AppointmentValidationPipe)
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Post()
  @Header('Cache-Control', 'no-store')
  @CreateAppointmentApi()
  create(
    @CurrentClientId() clientId: string,
    @IdempotencyKey(IdempotencyKeyPipe) idempotencyKey: string,
    @Body() body: CreateAppointmentDto,
  ) {
    return this.appointments.create(clientId, idempotencyKey, body);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  @ListAppointmentsApi()
  list(@CurrentClientId() clientId: string, @Query() query: AppointmentListQueryDto) {
    return this.appointments.list(clientId, query);
  }

  @Get('attempts/:idempotencyKey')
  @Header('Cache-Control', 'no-store')
  @AppointmentAttemptApi()
  attempt(
    @CurrentClientId() clientId: string,
    @Param('idempotencyKey', IdempotencyKeyPipe) idempotencyKey: string,
  ) {
    return this.appointments.attempt(clientId, idempotencyKey);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @AppointmentDetailApi()
  detail(@CurrentClientId() clientId: string, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.appointments.detail(clientId, id);
  }
}

@ManagementAppointmentsApi()
@Controller('management/appointments')
@UseGuards(ManagerGuard)
@UsePipes(AppointmentValidationPipe)
export class AppointmentsManagementController {
  constructor(private readonly appointments: AppointmentsService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @DailyAgendaApi()
  agenda(@Query() query: ManagementAgendaQueryDto) {
    return this.appointments.dailyAgenda(query);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ManagementAppointmentDetailApi()
  detail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.appointments.managementDetail(id);
  }
}
