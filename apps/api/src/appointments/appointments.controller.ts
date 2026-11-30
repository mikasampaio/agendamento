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
import { CurrentManagerId, ManagerGuard } from '../auth/auth.controller';
import { AppointmentsService } from './appointments.service';
import {
  AppointmentListQueryDto,
  AppointmentSlotsQueryDto,
  AttentionQueryDto,
  CancelAppointmentDto,
  CreateAppointmentDto,
  FinishAppointmentDto,
  ManagementAgendaQueryDto,
  ManualAppointmentDto,
  OverviewQueryDto,
  RescheduleAppointmentDto,
  ResizeAppointmentDto,
} from './dto/appointment.dto';
import { AppointmentValidationPipe } from './http/appointment-validation.pipe';
import {
  AppointmentAttemptApi,
  AppointmentDetailApi,
  AttentionApi,
  ChangeAppointmentApi,
  ChangeSlotsApi,
  ClientAppointmentsApi,
  CreateAppointmentApi,
  DailyAgendaApi,
  FinishAppointmentApi,
  ListAppointmentsApi,
  ManagementAppointmentDetailApi,
  ManagementAppointmentsApi,
  ManualAppointmentApi,
  OverviewApi,
  ResizeAppointmentApi,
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
  agenda(@CurrentManagerId() managerId: string, @Query() query: ManagementAgendaQueryDto) {
    return this.appointments.dailyAgenda(managerId, query);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  @ManualAppointmentApi()
  create(
    @Req() request: Request & { authenticatedManagerId: string },
    @IdempotencyKey(IdempotencyKeyPipe) key: string,
    @Body() body: ManualAppointmentDto,
  ) {
    return this.appointments.manualCreate(request.authenticatedManagerId, key, body);
  }

  @Get('overview')
  @Header('Cache-Control', 'no-store')
  @OverviewApi()
  overview(@CurrentManagerId() managerId: string, @Query() query: OverviewQueryDto) {
    return this.appointments.overview(managerId, query);
  }

  @Get('attention')
  @Header('Cache-Control', 'no-store')
  @AttentionApi()
  attention(@CurrentManagerId() managerId: string, @Query() query: AttentionQueryDto) {
    return this.appointments.attention(managerId, query);
  }

  @Post(':id/duration')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ResizeAppointmentApi()
  resize(
    @Req() request: Request & { authenticatedManagerId: string },
    @Param('id', new ParseUUIDPipe()) id: string,
    @IdempotencyKey(IdempotencyKeyPipe) key: string,
    @Body() body: ResizeAppointmentDto,
  ) {
    return this.appointments.resize(request.authenticatedManagerId, id, key, body.durationMinutes);
  }

  @Post(':id/finish')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @FinishAppointmentApi()
  finish(
    @Req() request: Request & { authenticatedManagerId: string },
    @Param('id', new ParseUUIDPipe()) id: string,
    @IdempotencyKey(IdempotencyKeyPipe) key: string,
    @Body() body: FinishAppointmentDto,
  ) {
    return this.appointments.finish(request.authenticatedManagerId, id, key, body);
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
  detail(@CurrentManagerId() managerId: string, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.appointments.managementDetail(managerId, id);
  }
}
