import { ApiBody, ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { z } from 'zod';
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

export function CatalogBody(dto: { schema: z.ZodType }) {
  return ApiBody({
    schema: z.toJSONSchema(dto.schema, { target: 'openapi-3.0', io: 'input' }) as SchemaObject,
  });
}

export function CatalogResponse(schema: z.ZodType, created = false) {
  const options = { schema: z.toJSONSchema(schema, { target: 'openapi-3.0' }) as SchemaObject };

  return created ? ApiCreatedResponse(options) : ApiOkResponse(options);
}
