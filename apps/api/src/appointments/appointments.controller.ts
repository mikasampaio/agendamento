import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import type { Request } from 'express';
import { ManagerGuard } from '../auth/auth.controller';
import { AppointmentsService } from './appointments.service';
import {
  AppointmentListQueryDto,
  AppointmentSlotsQueryDto,
  CancelAppointmentDto,
  CreateAppointmentDto,
  ManagementAgendaQueryDto,
  RescheduleAppointmentDto,
} from './dto/appointment.dto';
import { AppointmentValidationPipe } from './http/appointment-validation.pipe';
import {
  AppointmentAttemptApi,
  AppointmentDetailApi,
  ChangeAppointmentApi,
  ChangeSlotsApi,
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

  @Post(':id/cancel')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ChangeAppointmentApi('cancel', false)
  cancel(
    @CurrentClientId() actorId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @IdempotencyKey(IdempotencyKeyPipe) key: string,
    @Body() body: CancelAppointmentDto,
  ) {
    return this.appointments.change(actorId, false, id, key, 'cancel', body);
  }

  @Post(':id/reschedule')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ChangeAppointmentApi('reschedule', false)
  reschedule(
    @CurrentClientId() actorId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @IdempotencyKey(IdempotencyKeyPipe) key: string,
    @Body() body: RescheduleAppointmentDto,
  ) {
    return this.appointments.change(actorId, false, id, key, 'reschedule', body);
  }

  @Get(':id/slots')
  @Header('Cache-Control', 'no-store')
  @ChangeSlotsApi()
  slots(
    @CurrentClientId() actorId: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: AppointmentSlotsQueryDto,
  ) {
    return this.appointments.changeSlots(actorId, false, id, query.date);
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

  @Post(':id/cancel')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ChangeAppointmentApi('cancel', true)
  cancel(
    @Req() request: Request & { authenticatedManagerId: string },
    @Param('id', new ParseUUIDPipe()) id: string,
    @IdempotencyKey(IdempotencyKeyPipe) key: string,
    @Body() body: CancelAppointmentDto,
  ) {
    return this.appointments.change(request.authenticatedManagerId, true, id, key, 'cancel', body);
  }

  @Post(':id/reschedule')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ChangeAppointmentApi('reschedule', true)
  reschedule(
    @Req() request: Request & { authenticatedManagerId: string },
    @Param('id', new ParseUUIDPipe()) id: string,
    @IdempotencyKey(IdempotencyKeyPipe) key: string,
    @Body() body: RescheduleAppointmentDto,
  ) {
    return this.appointments.change(
      request.authenticatedManagerId,
      true,
      id,
      key,
      'reschedule',
      body,
    );
  }

  @Get(':id/slots')
  @Header('Cache-Control', 'no-store')
  @ChangeSlotsApi()
  slots(
    @Req() request: Request & { authenticatedManagerId: string },
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: AppointmentSlotsQueryDto,
  ) {
    return this.appointments.changeSlots(request.authenticatedManagerId, true, id, query.date);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @ManagementAppointmentDetailApi()
  detail(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.appointments.managementDetail(id);
  }
}
