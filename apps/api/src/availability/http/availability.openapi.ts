import { ApiBody, ApiOkResponse } from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { z } from 'zod';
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

export function AvailabilityBody() {
  return ApiBody({
    schema: z.toJSONSchema(AvailabilityConfigurationDto.schema, {
      target: 'openapi-3.0',
      io: 'input',
    }) as SchemaObject,
  });
}

export function AvailabilityResponse(schema: z.ZodType) {
  return ApiOkResponse({
    schema: z.toJSONSchema(schema, { target: 'openapi-3.0' }) as SchemaObject,
  });
}
