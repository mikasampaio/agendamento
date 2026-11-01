import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { z } from 'zod';
import { AUTH_SCHEMES } from '../../auth/http/session-cookies';
import { EstablishmentDto, ProfessionalDto, ServiceDto } from '../dto/catalog.dto';

export const serviceResponse = ServiceDto.schema.extend({ id: z.uuid() });
export const professionalResponse = ProfessionalDto.schema.extend({ id: z.uuid() });
export const publicServiceResponse = serviceResponse.omit({ active: true });
export const publicProfessionalResponse = professionalResponse.omit({
  active: true,
  serviceIds: true,
});
export const selectionResponse = z.object({
  service: publicServiceResponse,
  professional: publicProfessionalResponse,
});
export const establishmentResponse = EstablishmentDto.schema;

function CatalogBody(dto: { schema: z.ZodType }) {
  return ApiBody({
    schema: z.toJSONSchema(dto.schema, { target: 'openapi-3.0', io: 'input' }) as SchemaObject,
  });
}

function CatalogResponse(schema: z.ZodType, created = false) {
  const options = { schema: z.toJSONSchema(schema, { target: 'openapi-3.0' }) as SchemaObject };

  return created ? ApiCreatedResponse(options) : ApiOkResponse(options);
}

export function PublicCatalogApi() {
  return applyDecorators(
    ApiTags('Catálogo público'),
    ApiNotFoundResponse({ description: 'Registro indisponível.' }),
  );
}

export function PublicEstablishmentApi() {
  return applyDecorators(CatalogResponse(establishmentResponse));
}

export function PublicServicesApi() {
  return applyDecorators(CatalogResponse(z.array(publicServiceResponse)));
}

export function PublicServiceApi() {
  return applyDecorators(CatalogResponse(publicServiceResponse));
}

export function PublicServiceProfessionalsApi() {
  return applyDecorators(CatalogResponse(z.array(publicProfessionalResponse)));
}

export function PublicSelectionApi() {
  return applyDecorators(CatalogResponse(selectionResponse));
}

export function ManagementCatalogApi() {
  return applyDecorators(
    ApiTags('Gestão do catálogo'),
    ApiBearerAuth(AUTH_SCHEMES.mobile),
    ApiCookieAuth(AUTH_SCHEMES.access),
    ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' }),
    ApiForbiddenResponse({ description: 'Acesso exclusivo do gestor ou origem não permitida.' }),
    ApiBadRequestResponse({ description: 'Dados inválidos.' }),
    ApiNotFoundResponse({ description: 'Registro não encontrado.' }),
  );
}

export function ManagementEstablishmentApi() {
  return applyDecorators(CatalogResponse(establishmentResponse));
}

export function UpdateEstablishmentApi() {
  return applyDecorators(CatalogBody(EstablishmentDto), CatalogResponse(establishmentResponse));
}

export function ManagementServicesApi() {
  return applyDecorators(
    CatalogResponse(z.array(serviceResponse.extend({ futureReservationCount: z.number().int() }))),
  );
}

export function CreateServiceApi() {
  return applyDecorators(CatalogBody(ServiceDto), CatalogResponse(serviceResponse, true));
}

export function UpdateServiceApi() {
  return applyDecorators(CatalogBody(ServiceDto), CatalogResponse(serviceResponse));
}

export function ManagementProfessionalsApi() {
  return applyDecorators(
    CatalogResponse(
      z.array(professionalResponse.extend({ futureReservationCount: z.number().int() })),
    ),
  );
}

export function CreateProfessionalApi() {
  return applyDecorators(CatalogBody(ProfessionalDto), CatalogResponse(professionalResponse, true));
}

export function UpdateProfessionalApi() {
  return applyDecorators(CatalogBody(ProfessionalDto), CatalogResponse(professionalResponse));
}
