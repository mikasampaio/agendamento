import { z } from 'zod';

const name = z.string().trim().min(2).max(100);
const phone = z
  .string()
  .trim()
  .min(8)
  .max(25)
  .regex(/^\+?[0-9 ()-]+$/)
  .refine((value) => {
    const digits = value.replace(/\D/g, '').length;

    return digits >= 8 && digits <= 15;
  });

export class ServiceDto {
  static readonly schema = z
    .object({
      name,
      description: z.string().trim().max(2000),
      priceCents: z.number().int().min(0).max(2147483647),
      durationMinutes: z.number().int().min(1).max(1440),
      active: z.boolean(),
    })
    .strict();

  name!: string;
  description!: string;
  priceCents!: number;
  durationMinutes!: number;
  active!: boolean;
}

export class ProfessionalDto {
  static readonly schema = z
    .object({
      name,
      bio: z.string().trim().max(2000),
      active: z.boolean(),
      serviceIds: z
        .array(z.uuid())
        .max(500)
        .refine((ids) => new Set(ids).size === ids.length),
    })
    .strict();

  name!: string;
  bio!: string;
  active!: boolean;
  serviceIds!: string[];
}

export class EstablishmentDto {
  static readonly schema = z
    .object({
      name,
      address: z.string().trim().min(5).max(500),
      phone,
      timezone: z
        .string()
        .trim()
        .min(1)
        .max(100)
        .refine((value) => {
          try {
            new Intl.DateTimeFormat('pt-BR', { timeZone: value });

            return true;
          } catch {
            return false;
          }
        }),
    })
    .strict();

  name!: string;
  address!: string;
  phone!: string;
  timezone!: string;
}
