import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { z } from 'zod';
import { AUTH_SCHEMES } from '../../auth/http/session-cookies';
import { ApiUnitQuery } from '../../units/unit-query';
import {
  CategoryDto,
  EstablishmentDto,
  ProfessionalDto,
  PromotionDto,
  ServiceDto,
  TimezoneDto,
  TransferProfessionalDto,
} from '../dto/catalog.dto';

const unitId = z.number().int().describe('Unidade a que o registro pertence.');
export const serviceResponse = ServiceDto.schema.extend({ id: z.uuid(), unitId });
export const professionalResponse = ProfessionalDto.schema.extend({ id: z.uuid(), unitId });
export const promotionResponse = z.object({
  kind: z.enum(['PERCENT', 'AMOUNT']),
  value: z.number().int().describe('PERCENT: 1–100. AMOUNT: centavos.'),
  startDate: z.string().describe('Data civil inicial, inclusiva, no fuso da unidade.'),
  endDate: z.string().describe('Data civil final, inclusiva, no fuso da unidade.'),
});
export const managedPromotionResponse = promotionResponse.extend({ id: z.uuid() });
export const publicServiceResponse = serviceResponse.omit({ active: true, unitId: true }).extend({
  promotions: z
    .array(promotionResponse)
    .describe('Promoções ainda não encerradas, aplicadas pela data do atendimento.'),
});
export const categoryResponse = CategoryDto.schema.extend({ id: z.uuid() });
export const publicCategoryResponse = z.object({
  id: z.uuid(),
  name: z.string().describe('Categoria ativa com ao menos um serviço ativo na unidade.'),
});
export const publicProfessionalResponse = professionalResponse.omit({
  active: true,
  serviceIds: true,
  unitId: true,
});
export const publicProfessionalListResponse = professionalResponse
  .omit({ active: true, unitId: true })
  .extend({ serviceIds: z.array(z.uuid()).describe('Serviços ativos habilitados.') });
export const publicProfessionalDetailResponse = publicProfessionalResponse.extend({
  services: z.array(publicServiceResponse).describe('Serviços ativos habilitados.'),
});
export const selectionResponse = z.object({
  service: publicServiceResponse,
  professional: publicProfessionalResponse,
});
export const publicEstablishmentResponse = z.object({
  name: z.string(),
  address: z.string().describe('Endereço formatado pela API.'),
  phone: z.string(),
  timezone: z.string(),
});
export const publicUnitResponse = publicEstablishmentResponse.extend({ id: z.number().int() });
export const establishmentResponse = publicEstablishmentResponse.extend({
  id: z.number().int(),
  active: z.boolean().describe('Unidade inativa não aparece no app nem aceita novas reservas.'),
  postalCode: z.string().nullable().describe('Nulo enquanto o endereço legado não for editado.'),
  street: z.string().nullable(),
  number: z.string().nullable(),
  complement: z.string(),
  neighborhood: z.string().nullable(),
  city: z.string().nullable(),
  state: z.string().nullable(),
});

export function CatalogBody(dto: { schema: z.ZodType }) {
  return ApiBody({
    schema: z.toJSONSchema(dto.schema, { target: 'openapi-3.0', io: 'input' }) as SchemaObject,
  });
}

export function CatalogResponse(schema: z.ZodType, created = false) {
  const options = { schema: z.toJSONSchema(schema, { target: 'openapi-3.0' }) as SchemaObject };

  return created ? ApiCreatedResponse(options) : ApiOkResponse(options);
}

export function PublicCatalogApi() {
  return applyDecorators(
    ApiTags('Catálogo público'),
    ApiNotFoundResponse({ description: 'Registro indisponível.' }),
  );
}

export function PublicUnitsApi() {
  return applyDecorators(CatalogResponse(z.array(publicUnitResponse)));
}

export function PublicEstablishmentApi() {
  return applyDecorators(ApiUnitQuery(), CatalogResponse(publicEstablishmentResponse));
}

export function PublicCategoriesApi() {
  return applyDecorators(ApiUnitQuery(), CatalogResponse(z.array(publicCategoryResponse)));
}

export function PublicServicesApi() {
  return applyDecorators(
    ApiUnitQuery(),
    ApiQuery({
      name: 'categoryId',
      required: false,
      type: String,
      description: 'Filtra por categoria.',
    }),
    CatalogResponse(z.array(publicServiceResponse)),
  );
}

export function PublicServiceApi() {
  return applyDecorators(CatalogResponse(publicServiceResponse));
}

export function PublicServiceProfessionalsApi() {
  return applyDecorators(CatalogResponse(z.array(publicProfessionalResponse)));
}

export function PublicProfessionalsApi() {
  return applyDecorators(ApiUnitQuery(), CatalogResponse(z.array(publicProfessionalListResponse)));
}

export function PublicProfessionalApi() {
  return applyDecorators(CatalogResponse(publicProfessionalDetailResponse));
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
    ApiForbiddenResponse({
      description: 'Acesso exclusivo do gestor, sem acesso à unidade ou origem não permitida.',
    }),
    ApiBadRequestResponse({ description: 'Dados inválidos ou unidade não informada.' }),
    ApiNotFoundResponse({ description: 'Registro não encontrado.' }),
  );
}

export function ManagementEstablishmentApi() {
  return applyDecorators(ApiUnitQuery(), CatalogResponse(establishmentResponse));
}

export function UpdateEstablishmentApi() {
  return applyDecorators(
    ApiUnitQuery(),
    CatalogBody(EstablishmentDto),
    CatalogResponse(establishmentResponse),
  );
}

export function UpdateTimezoneApi() {
  return applyDecorators(
    ApiUnitQuery(),
    CatalogBody(TimezoneDto),
    CatalogResponse(establishmentResponse),
    ApiConflictResponse({
      description: 'TIMEZONE_CONFLICT: o novo fuso deixa reservas futuras fora do expediente.',
    }),
  );
}

export function ManagementCategoriesApi() {
  return applyDecorators(CatalogResponse(z.array(categoryResponse)));
}

export function CreateCategoryApi() {
  return applyDecorators(
    CatalogBody(CategoryDto),
    CatalogResponse(categoryResponse, true),
    ApiForbiddenResponse({ description: 'Gestão de categorias é exclusiva do dono da rede.' }),
  );
}

export function UpdateCategoryApi() {
  return applyDecorators(
    CatalogBody(CategoryDto),
    CatalogResponse(categoryResponse),
    ApiForbiddenResponse({ description: 'Gestão de categorias é exclusiva do dono da rede.' }),
  );
}

export function ManagementServicesApi() {
  return applyDecorators(
    ApiUnitQuery(),
    CatalogResponse(
      z.array(
        serviceResponse.extend({
          futureReservationCount: z.number().int(),
          promotions: z.array(managedPromotionResponse),
        }),
      ),
    ),
  );
}

export function CreateServiceApi() {
  return applyDecorators(
    ApiUnitQuery(),
    CatalogBody(ServiceDto),
    CatalogResponse(serviceResponse, true),
  );
}

export function UpdateServiceApi() {
  return applyDecorators(CatalogBody(ServiceDto), CatalogResponse(serviceResponse));
}

export function ManagementProfessionalsApi() {
  return applyDecorators(
    ApiUnitQuery(),
    CatalogResponse(
      z.array(professionalResponse.extend({ futureReservationCount: z.number().int() })),
    ),
  );
}

export function CreateProfessionalApi() {
  return applyDecorators(
    ApiUnitQuery(),
    CatalogBody(ProfessionalDto),
    CatalogResponse(professionalResponse, true),
  );
}

export function UpdateProfessionalApi() {
  return applyDecorators(CatalogBody(ProfessionalDto), CatalogResponse(professionalResponse));
}

export function CreatePromotionApi() {
  return applyDecorators(
    CatalogBody(PromotionDto),
    CatalogResponse(managedPromotionResponse, true),
    ApiConflictResponse({ description: 'Já existe promoção do serviço no período.' }),
  );
}

export function DeletePromotionApi() {
  return applyDecorators(ApiNoContentResponse({ description: 'Promoção removida.' }));
}

export function TransferProfessionalApi() {
  return applyDecorators(
    CatalogBody(TransferProfessionalDto),
    CatalogResponse(professionalResponse),
    ApiConflictResponse({
      description: 'PROFESSIONAL_HAS_FUTURE_RESERVATIONS: há reservas em andamento ou futuras.',
    }),
  );
}
