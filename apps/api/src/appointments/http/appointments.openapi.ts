import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { z } from 'zod';
import { AUTH_SCHEMES } from '../../auth/http/session-cookies';
import { slotsResponse } from '../../availability/http/availability.openapi';
import {
  CancelAppointmentDto,
  CreateAppointmentDto,
  RescheduleAppointmentDto,
} from '../dto/appointment.dto';

const serviceSnapshot = z.object({
  id: z.uuid(),
  name: z.string(),
  priceCents: z.number().int(),
  durationMinutes: z.number().int(),
});
const professional = z.object({ id: z.uuid(), name: z.string() });
export const clientAppointmentResponse = z.object({
  id: z.uuid(),
  status: z.enum(['CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW']),
  startAt: z.iso.datetime(),
  endAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
  timezone: z.string(),
  localDate: z.string(),
  localTime: z.string(),
  service: serviceSnapshot,
  professional,
});
export const managementAppointmentResponse = clientAppointmentResponse.extend({
  client: z
    .object({ id: z.uuid(), name: z.string(), phone: z.string(), email: z.email() })
    .nullable(),
  events: z.array(
    z.object({
      id: z.uuid(),
      type: z.enum(['CREATED', 'CANCELLED', 'RESCHEDULED']),
      reason: z.string().nullable(),
      previousStartAt: z.iso.datetime().nullable(),
      previousEndAt: z.iso.datetime().nullable(),
      newStartAt: z.iso.datetime().nullable(),
      newEndAt: z.iso.datetime().nullable(),
      actorUserId: z.uuid(),
      createdAt: z.iso.datetime(),
    }),
  ),
});
export const dailyAgendaResponse = z.object({
  date: z.string(),
  timezone: z.string(),
  appointments: z.array(managementAppointmentResponse),
});

function AppointmentBody() {
  return ApiBody({
    schema: z.toJSONSchema(CreateAppointmentDto.schema, {
      target: 'openapi-3.0',
      io: 'input',
    }) as SchemaObject,
  });
}

function AppointmentResponse(schema: z.ZodType, created = false) {
  const options = { schema: z.toJSONSchema(schema, { target: 'openapi-3.0' }) as SchemaObject };

  return created ? ApiCreatedResponse(options) : ApiOkResponse(options);
}

export function ClientAppointmentsApi() {
  return applyDecorators(
    ApiTags('Agendamentos do cliente'),
    ApiBearerAuth(AUTH_SCHEMES.mobile),
    ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' }),
    ApiForbiddenResponse({ description: 'Acesso exclusivo do cliente.' }),
  );
}

export function CreateAppointmentApi() {
  return applyDecorators(
    AppointmentBody(),
    AppointmentResponse(clientAppointmentResponse, true),
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description: 'Identifica uma tentativa de criação. Reutilize após timeout com o mesmo corpo.',
    }),
    ApiBadRequestResponse({ description: 'Corpo ou chave de idempotência inválidos.' }),
    ApiConflictResponse({
      description: 'Horário ocupado, conflito do cliente ou chave reutilizada com outro corpo.',
    }),
  );
}

export function ListAppointmentsApi() {
  return applyDecorators(
    ApiQuery({ name: 'scope', enum: ['upcoming', 'history'], required: false }),
    AppointmentResponse(z.array(clientAppointmentResponse)),
  );
}

export function AppointmentAttemptApi() {
  return applyDecorators(
    AppointmentResponse(clientAppointmentResponse),
    ApiNotFoundResponse({ description: 'Tentativa sem resultado persistido.' }),
  );
}

export function AppointmentDetailApi() {
  return applyDecorators(
    AppointmentResponse(clientAppointmentResponse),
    ApiNotFoundResponse({ description: 'Agendamento inexistente ou pertencente a outro cliente.' }),
  );
}

export function ManagementAppointmentsApi() {
  return applyDecorators(
    ApiTags('Agenda do gestor'),
    ApiBearerAuth(AUTH_SCHEMES.mobile),
    ApiCookieAuth(AUTH_SCHEMES.access),
    ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' }),
    ApiForbiddenResponse({ description: 'Acesso exclusivo do gestor.' }),
    ApiNotFoundResponse({ description: 'Agendamento não encontrado.' }),
  );
}

export function DailyAgendaApi() {
  return applyDecorators(
    ApiQuery({ name: 'professionalId', type: String, format: 'uuid', required: false }),
    ApiQuery({ name: 'date', type: String, format: 'date' }),
    AppointmentResponse(dailyAgendaResponse),
  );
}

export function ManagementAppointmentDetailApi() {
  return applyDecorators(AppointmentResponse(managementAppointmentResponse));
}

export function ChangeAppointmentApi(action: 'cancel' | 'reschedule', manager: boolean) {
  const dto = action === 'cancel' ? CancelAppointmentDto : RescheduleAppointmentDto;

  return applyDecorators(
    ApiBody({
      schema: z.toJSONSchema(manager ? dto.schema.required({ reason: true }) : dto.schema, {
        target: 'openapi-3.0',
        io: 'input',
      }) as SchemaObject,
    }),
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description: 'Reutilize a mesma chave e corpo em tentativas incertas.',
    }),
    AppointmentResponse(manager ? managementAppointmentResponse : clientAppointmentResponse),
    ApiBadRequestResponse({
      description: 'Corpo ou chave inválidos; gestor deve informar motivo.',
    }),
    ApiNotFoundResponse({ description: 'Agendamento inexistente ou de outro cliente.' }),
    ApiConflictResponse({
      description: 'Prazo vencido, estado inválido, conflito ou chave reutilizada.',
    }),
  );
}

export function ChangeSlotsApi() {
  return applyDecorators(
    ApiQuery({ name: 'date', type: String, format: 'date' }),
    AppointmentResponse(slotsResponse),
    ApiConflictResponse({ description: 'Prazo vencido ou estado inválido.' }),
  );
}
