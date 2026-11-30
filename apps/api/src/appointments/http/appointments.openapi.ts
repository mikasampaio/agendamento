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
import { ApiUnitQuery } from '../../units/unit-query';
import {
  CancelAppointmentDto,
  CreateAppointmentDto,
  FinishAppointmentDto,
  ManualAppointmentDto,
  RescheduleAppointmentDto,
  ResizeAppointmentDto,
} from '../dto/appointment.dto';

const serviceSnapshot = z.object({
  id: z.uuid(),
  name: z.string(),
  priceCents: z.number().int().describe('Valor confirmado (com desconto, se houver).'),
  discountCents: z.number().int().describe('Desconto de promoção confirmado.'),
  listPriceCents: z.number().int().describe('Preço de tabela na confirmação.'),
  durationMinutes: z.number().int(),
});
const professional = z.object({ id: z.uuid(), name: z.string() });
const unit = z
  .object({ id: z.number().int(), name: z.string(), address: z.string() })
  .describe('Unidade da reserva, com nome e endereço como estavam na confirmação.');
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
  unit,
});
export const managementAppointmentResponse = clientAppointmentResponse.extend({
  client: z
    .object({ id: z.uuid(), name: z.string(), phone: z.string(), email: z.email() })
    .nullable(),
  walkInContact: z.object({ name: z.string(), phone: z.string() }).nullable(),
  catalogWarnings: z.array(z.enum(['SERVICE_INACTIVE', 'PROFESSIONAL_INACTIVE'])),
  allowedActions: z.object({
    cancel: z.boolean(),
    reschedule: z.boolean(),
    finish: z.boolean(),
    resize: z.boolean(),
  }),
  events: z.array(
    z.object({
      id: z.uuid(),
      type: z.enum([
        'CREATED',
        'CANCELLED',
        'RESCHEDULED',
        'COMPLETED',
        'NO_SHOW',
        'DURATION_CHANGED',
      ]),
      previousStatus: clientAppointmentResponse.shape.status.nullable(),
      newStatus: clientAppointmentResponse.shape.status.nullable(),
      actorUser: z.object({ name: z.string(), role: z.enum(['CLIENT', 'MANAGER', 'OWNER']) }),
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
export const managementAppointmentSummary = managementAppointmentResponse
  .omit({ events: true, client: true, walkInContact: true })
  .extend({
    client: z.object({ id: z.uuid(), name: z.string() }).nullable(),
    walkInContact: z.object({ name: z.string() }).nullable(),
  });
export const dailyAgendaResponse = z.object({
  date: z.string(),
  timezone: z.string(),
  appointments: z.array(managementAppointmentSummary),
  page: z.number().int(),
  pageSize: z.number().int(),
  total: z.number().int(),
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
    ApiForbiddenResponse({ description: 'Acesso exclusivo do gestor ou sem acesso à unidade.' }),
    ApiNotFoundResponse({ description: 'Agendamento não encontrado.' }),
  );
}

export function DailyAgendaApi() {
  return applyDecorators(
    ApiUnitQuery(),
    ApiQuery({ name: 'professionalId', type: String, format: 'uuid', required: false }),
    ApiQuery({ name: 'date', type: String, format: 'date' }),
    ApiQuery({
      name: 'status',
      enum: ['CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW'],
      required: false,
    }),
    ...paginationDocumentation(),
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

function paginationDocumentation() {
  return [
    ApiQuery({ name: 'page', required: false, type: Number, minimum: 1, maximum: 100000 }),
    ApiQuery({ name: 'pageSize', required: false, type: Number, minimum: 1, maximum: 100 }),
  ];
}

export function ManualAppointmentApi() {
  return applyDecorators(
    ApiBody({
      schema: z.toJSONSchema(ManualAppointmentDto.schema, {
        target: 'openapi-3.0',
        io: 'input',
      }) as SchemaObject,
    }),
    ApiHeader({ name: 'Idempotency-Key', required: true }),
    AppointmentResponse(managementAppointmentResponse, true),
    ApiBadRequestResponse({
      description: 'Escolha cliente cadastrado ou contato de balcão, sem campos extras.',
    }),
    ApiConflictResponse({
      description: 'Conflito de horário/cliente, catálogo alterado ou chave reutilizada.',
    }),
  );
}

export function FinishAppointmentApi() {
  return applyDecorators(
    ApiBody({
      schema: z.toJSONSchema(FinishAppointmentDto.schema, {
        target: 'openapi-3.0',
        io: 'input',
      }) as SchemaObject,
    }),
    ApiHeader({ name: 'Idempotency-Key', required: true }),
    AppointmentResponse(managementAppointmentResponse),
    ApiBadRequestResponse({ description: 'Estado de destino ou corpo inválido.' }),
    ApiConflictResponse({
      description: 'Reserva não confirmada, início futuro ou chave reutilizada.',
    }),
  );
}

export function OverviewApi() {
  return applyDecorators(
    ApiUnitQuery(),
    AppointmentResponse(
      z.object({
        clients: z.number().int().describe('Total de contas CLIENT na rede.'),
        revenueTodayCents: z
          .number()
          .int()
          .describe('Soma dos atendimentos concluídos hoje (fuso da unidade).'),
        topServices: z.array(
          z.object({ serviceId: z.uuid(), name: z.string(), count: z.number().int() }),
        ),
      }),
    ),
    ApiBadRequestResponse({ description: 'Unidade inválida.' }),
  );
}

export function AttentionApi() {
  return applyDecorators(
    ApiUnitQuery(),
    ...paginationDocumentation(),
    AppointmentResponse(dailyAgendaResponse.omit({ date: true, timezone: true })),
    ApiBadRequestResponse({ description: 'Paginação inválida.' }),
  );
}

export function ResizeAppointmentApi() {
  return applyDecorators(
    ApiBody({
      schema: z.toJSONSchema(ResizeAppointmentDto.schema, {
        target: 'openapi-3.0',
        io: 'input',
      }) as SchemaObject,
    }),
    ApiHeader({
      name: 'Idempotency-Key',
      required: true,
      description: 'Reutilize a mesma chave e corpo em tentativas incertas.',
    }),
    AppointmentResponse(managementAppointmentResponse),
    ApiConflictResponse({
      description: 'Não confirmado, conflito com bloqueio/reserva ou chave reutilizada.',
    }),
  );
}
