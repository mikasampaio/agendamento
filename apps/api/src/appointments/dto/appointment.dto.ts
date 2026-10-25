import { z } from 'zod';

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
    })
    .strict();

  date!: string;
  professionalId?: string;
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

export class AppointmentSlotsQueryDto {
  static readonly schema = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }).strict();

  date!: string;
}
