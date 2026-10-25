import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCookieAuth,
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
import { AvailabilityConfigurationDto } from '../dto/availability.dto';

export const configurationResponse = AvailabilityConfigurationDto.schema;
export const policyResponse = z.object({
  timezone: z.string(),
  minimumAdvanceMinutes: z.number(),
  maximumAdvanceDays: z.number(),
  today: z.string(),
  maximumDate: z.string(),
});
export const slotsResponse = z.object({
  date: z.string(),
  timezone: z.string(),
  serviceId: z.uuid(),
  professionalId: z.uuid(),
  durationMinutes: z.number(),
  slots: z.array(
    z.object({ startAt: z.iso.datetime(), endAt: z.iso.datetime(), localTime: z.string() }),
  ),
});
export const conflictResponse = z.object({
  message: z.string(),
  conflicts: z.array(
    z.object({ id: z.uuid(), startAt: z.iso.datetime(), endAt: z.iso.datetime() }),
  ),
});

function AvailabilityBody() {
  return ApiBody({
    schema: z.toJSONSchema(AvailabilityConfigurationDto.schema, {
      target: 'openapi-3.0',
      io: 'input',
    }) as SchemaObject,
  });
}

function AvailabilityResponse(schema: z.ZodType) {
  return ApiOkResponse({
    schema: z.toJSONSchema(schema, { target: 'openapi-3.0' }) as SchemaObject,
  });
}

export function PublicAvailabilityApi() {
  return applyDecorators(
    ApiTags('Disponibilidade pública'),
    ApiBadRequestResponse({ description: 'Data ou parâmetros inválidos.' }),
    ApiNotFoundResponse({ description: 'Serviço ou profissional indisponível.' }),
  );
}

export function AvailabilityPolicyApi() {
  return applyDecorators(AvailabilityResponse(policyResponse));
}

export function AvailabilitySlotsApi() {
  return applyDecorators(
    ApiQuery({ name: 'date', type: String, format: 'date' }),
    ApiQuery({ name: 'professionalId', type: String, format: 'uuid' }),
    ApiQuery({ name: 'serviceId', type: String, format: 'uuid' }),
    AvailabilityResponse(slotsResponse),
  );
}

export function ManagementAvailabilityApi() {
  return applyDecorators(
    ApiTags('Gestão da disponibilidade'),
    ApiBearerAuth(AUTH_SCHEMES.mobile),
    ApiCookieAuth(AUTH_SCHEMES.access),
    ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' }),
    ApiForbiddenResponse({ description: 'Acesso exclusivo do gestor ou origem não permitida.' }),
    ApiBadRequestResponse({ description: 'Datas ou intervalos inválidos ou sobrepostos.' }),
    ApiNotFoundResponse({ description: 'Profissional não encontrado.' }),
  );
}

export function AvailabilityConfigurationApi() {
  return applyDecorators(AvailabilityResponse(configurationResponse));
}

export function UpdateAvailabilityConfigurationApi() {
  return applyDecorators(
    AvailabilityBody(),
    AvailabilityResponse(configurationResponse),
    ApiConflictResponse({
      description: 'A configuração conflita com reservas futuras.',
      schema: z.toJSONSchema(conflictResponse, { target: 'openapi-3.0' }) as SchemaObject,
    }),
  );
}
