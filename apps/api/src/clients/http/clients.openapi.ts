import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { z } from 'zod';
import { AUTH_SCHEMES } from '../../auth/http/session-cookies';
import { CreateClientDto, CreatePaymentDto, UpdateClientDto } from '../dto/client.dto';

const method = z.enum(['CASH', 'CARD', 'PIX', 'OTHER']);
const clientRecord = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.email(),
  phone: z.string(),
  active: z.boolean(),
});
const payment = z.object({
  id: z.uuid(),
  amountCents: z.number().int(),
  method,
  paidOn: z.string(),
  note: z.string().nullable(),
  createdAt: z.iso.datetime(),
});
const clientDetail = clientRecord.extend({
  notes: z.string().nullable(),
  birthDate: z.string().nullable(),
  createdAt: z.iso.datetime(),
  payments: z.array(payment),
  completedAppointments: z.array(
    z.object({
      id: z.uuid(),
      date: z.string(),
      serviceName: z.string(),
      priceCents: z.number().int(),
      unitName: z.string(),
    }),
  ),
  totals: z.object({
    paidTotalCents: z.number().int(),
    completedCount: z.number().int(),
    completedTotalCents: z.number().int(),
  }),
});

const body = (schema: z.ZodType) =>
  ApiBody({
    schema: z.toJSONSchema(schema, { target: 'openapi-3.0', io: 'input' }) as SchemaObject,
  });
const ok = (schema: z.ZodType, created = false) => {
  const options = { schema: z.toJSONSchema(schema, { target: 'openapi-3.0' }) as SchemaObject };

  return created ? ApiCreatedResponse(options) : ApiOkResponse(options);
};

export function ClientsApi() {
  return applyDecorators(
    ApiTags('Clientes do gestor'),
    ApiBearerAuth(AUTH_SCHEMES.mobile),
    ApiCookieAuth(AUTH_SCHEMES.access),
    ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' }),
    ApiForbiddenResponse({ description: 'Acesso exclusivo do gestor.' }),
    ApiNotFoundResponse({ description: 'Cliente não encontrado.' }),
  );
}

export function ClientListApi() {
  return applyDecorators(
    ApiQuery({ name: 'search', type: String, required: false, maxLength: 100 }),
    ApiQuery({ name: 'page', required: false, type: Number, minimum: 1 }),
    ApiQuery({ name: 'pageSize', required: false, type: Number, minimum: 1, maximum: 100 }),
    ok(
      z.object({
        page: z.number().int(),
        pageSize: z.number().int(),
        total: z.number().int(),
        clients: z.array(clientRecord),
      }),
    ),
    ApiBadRequestResponse({ description: 'Busca ou paginação inválida.' }),
  );
}

export function CreateClientApi() {
  return applyDecorators(
    body(CreateClientDto.schema),
    ok(clientRecord, true),
    ApiBadRequestResponse({ description: 'Nome, e-mail, telefone ou campo extra inválido.' }),
    ApiConflictResponse({ description: 'Já existe uma conta com esse e-mail.' }),
  );
}

export function ClientDetailApi() {
  return applyDecorators(ok(clientDetail));
}

export function UpdateClientApi() {
  return applyDecorators(
    body(UpdateClientDto.schema),
    ok(clientRecord),
    ApiBadRequestResponse({ description: 'Nenhum campo válido para atualizar.' }),
    ApiConflictResponse({ description: 'Já existe uma conta com esse e-mail.' }),
  );
}

export function CreatePaymentApi() {
  return applyDecorators(
    body(CreatePaymentDto.schema),
    ok(payment, true),
    ApiBadRequestResponse({ description: 'Valor, método ou data inválidos.' }),
  );
}

export function DeletePaymentApi() {
  return applyDecorators(
    ok(z.object({ id: z.uuid() })),
    ApiNotFoundResponse({ description: 'Pagamento não encontrado.' }),
  );
}
