import { z } from 'zod';

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const time = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/);
const interval = z.object({ start: time, end: time }).strict();

export class AvailabilityQueryDto {
  static readonly schema = z
    .object({ serviceId: z.uuid(), professionalId: z.uuid(), date })
    .strict();

  serviceId!: string;
  professionalId!: string;
  date!: string;
}

export class AvailabilityConfigurationDto {
  static readonly schema = z
    .object({
      weekly: z
        .array(
          z
            .object({
              weekday: z.number().int().min(0).max(6),
              intervals: z.array(interval).max(12),
            })
            .strict(),
        )
        .length(7),
      blocks: z
        .array(
          z
            .object({
              date,
              start: time,
              end: time,
              reason: z.string().trim().min(2).max(200),
            })
            .strict(),
        )
        .max(500),
    })
    .strict()
    .refine((data) => new Set(data.weekly.map(({ weekday }) => weekday)).size === 7);

  weekly!: { weekday: number; intervals: { start: string; end: string }[] }[];
  blocks!: { date: string; start: string; end: string; reason: string }[];
}
