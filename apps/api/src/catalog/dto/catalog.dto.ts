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
      // Categoria da rede; nulo ou ausente = sem categoria (mantém compatível corpos anteriores).
      categoryId: z.uuid().nullish(),
    })
    .strict();

  name!: string;
  description!: string;
  priceCents!: number;
  durationMinutes!: number;
  active!: boolean;
  categoryId?: string | null;
}

/** Categoria da rede (taxonomia da marca); desativar preserva as atribuições dos serviços. */
export class CategoryDto {
  static readonly schema = z.object({ name, active: z.boolean() }).strict();

  name!: string;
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

export const BRAZILIAN_STATES = [
  'AC',
  'AL',
  'AM',
  'AP',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MG',
  'MS',
  'MT',
  'PA',
  'PB',
  'PE',
  'PI',
  'PR',
  'RJ',
  'RN',
  'RO',
  'RR',
  'RS',
  'SC',
  'SE',
  'SP',
  'TO',
] as const;

const timezone = z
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
  });

const addressText = (min: number, max: number) => z.string().trim().min(min).max(max);

export class EstablishmentDto {
  static readonly schema = z
    .object({
      name,
      phone,
      postalCode: z.string().regex(/^[0-9]{8}$/),
      street: addressText(2, 200),
      number: addressText(1, 20),
      complement: z.string().trim().max(100),
      neighborhood: addressText(2, 100),
      city: addressText(2, 100),
      state: z.enum(BRAZILIAN_STATES),
    })
    .strict();

  name!: string;
  phone!: string;
  postalCode!: string;
  street!: string;
  number!: string;
  complement!: string;
  neighborhood!: string;
  city!: string;
  state!: (typeof BRAZILIAN_STATES)[number];
}

/** Texto único exibido pelo app e pela projeção pública: "Rua, 120, Sala 2 — Bairro, Cidade/UF — CEP 01000-000". */
export function formatAddress(data: {
  postalCode: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
}) {
  const line = [data.street, data.number, data.complement].filter(Boolean).join(', ');
  const postalCode = `${data.postalCode.slice(0, 5)}-${data.postalCode.slice(5)}`;

  return `${line} — ${data.neighborhood}, ${data.city}/${data.state} — CEP ${postalCode}`;
}

/** Nova unidade do profissional (transferência). */
export class TransferProfessionalDto {
  static readonly schema = z.object({ unitId: z.number().int().min(1) }).strict();

  unitId!: number;
}

/** Nova unidade da rede: dados e endereço estruturado, mais o fuso (IANA). */
export class UnitDto {
  static readonly schema = EstablishmentDto.schema.extend({ timezone }).strict();

  name!: string;
  phone!: string;
  postalCode!: string;
  street!: string;
  number!: string;
  complement!: string;
  neighborhood!: string;
  city!: string;
  state!: (typeof BRAZILIAN_STATES)[number];
  timezone!: string;
}

/** Ativa ou desativa uma unidade (desativar preserva reservas). */
export class UnitStatusDto {
  static readonly schema = z.object({ active: z.boolean() }).strict();

  active!: boolean;
}

export class TimezoneDto {
  static readonly schema = z.object({ timezone }).strict();

  timezone!: string;
}

const civilDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const instant = new Date(`${value}T00:00:00Z`);

    return !Number.isNaN(instant.getTime()) && instant.toISOString().slice(0, 10) === value;
  });

/** Promoção de um serviço: datas civis no fuso da unidade, ambas inclusivas. */
export class PromotionDto {
  static readonly schema = z
    .object({
      kind: z.enum(['PERCENT', 'AMOUNT']),
      value: z.number().int().min(1).max(2147483647),
      startDate: civilDate,
      endDate: civilDate,
    })
    .strict()
    .refine((data) => data.kind !== 'PERCENT' || data.value <= 100, { path: ['value'] })
    .refine((data) => data.startDate <= data.endDate, { path: ['endDate'] });

  kind!: 'PERCENT' | 'AMOUNT';
  value!: number;
  startDate!: string;
  endDate!: string;
}
