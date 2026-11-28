import { z } from 'zod';
import { schemas } from '../../auth/dto/auth.schemas';

const status = z.enum(['CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW']);
const pagination = {
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
};
/** Unidade da listagem de gestão; opcional só na transição (ver UnitAccess). */
const unitId = z.coerce.number().int().min(1);
const customer = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('REGISTERED'), clientId: z.uuid() }).strict(),
  z.object({ kind: z.literal('WALK_IN'), ...schemas.profile.shape }).strict(),
]);

export class CreateAppointmentDto {
  static readonly schema = z
    .object({
      serviceId: z.uuid(),
      professionalId: z.uuid(),
      startAt: z.iso.datetime({ offset: true }),
      expectedServiceName: z.string().trim().min(2).max(100),
      expectedPriceCents: z.number().int().min(0).max(2147483647),
      expectedDurationMinutes: z.number().int().min(1).max(1440),
    })
    .strict();

  serviceId!: string;
  professionalId!: string;
  startAt!: string;
  expectedServiceName!: string;
  expectedPriceCents!: number;
  expectedDurationMinutes!: number;
}

export class AppointmentListQueryDto {
  static readonly schema = z
    .object({ scope: z.enum(['upcoming', 'history']).default('upcoming') })
    .strict();

  scope!: 'upcoming' | 'history';
}

export class ManagementAgendaQueryDto {
  static readonly schema = z
    .object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      professionalId: z.uuid().optional(),
      status: status.optional(),
      unitId,
      ...pagination,
    })
    .strict();

  date!: string;
  professionalId?: string;
  status?: z.infer<typeof status>;
  unitId!: number;
  page!: number;
  pageSize!: number;
}

export class CancelAppointmentDto {
  static readonly schema = z
    .object({ reason: z.string().trim().min(1).max(500).optional() })
    .strict();

  reason?: string;
}

export class RescheduleAppointmentDto {
  static readonly schema = CancelAppointmentDto.schema.extend({
    startAt: z.iso.datetime({ offset: true }),
  });

  startAt!: string;
  reason?: string;
}

/** Nova duração (minutos) de uma reserva confirmada; o início e o preço não mudam. */
export class ResizeAppointmentDto {
  static readonly schema = z
    .object({ durationMinutes: z.number().int().min(15).max(1440) })
    .strict();

  durationMinutes!: number;
}

export class AppointmentSlotsQueryDto {
  static readonly schema = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).strict();

  date!: string;
}

export class ManualAppointmentDto extends CreateAppointmentDto {
  static readonly schema = CreateAppointmentDto.schema.extend({ customer });

  customer!: z.infer<typeof customer>;
}

export class FinishAppointmentDto {
  static readonly schema = z
    .object({
      status: z.enum(['COMPLETED', 'NO_SHOW']),
      reason: z.string().trim().min(1).max(500).optional(),
    })
    .strict();

  status!: 'COMPLETED' | 'NO_SHOW';
  reason?: string;
}

export class ClientSearchQueryDto {
  static readonly schema = z
    .object({ search: z.string().trim().min(2).max(100), ...pagination })
    .strict();

  search!: string;
  page!: number;
  pageSize!: number;
}

export class AttentionQueryDto {
  static readonly schema = z.object({ unitId, ...pagination }).strict();

  unitId!: number;
  page!: number;
  pageSize!: number;
}
