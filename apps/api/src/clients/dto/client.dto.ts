import { z } from 'zod';
import { schemas } from '../../auth/dto/auth.schemas';

const pagination = {
  page: z.coerce.number().int().min(1).max(100000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
};

const email = schemas.register.shape.email;
const birthDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.');
const notes = z.string().trim().max(2000);

export class ClientListQueryDto {
  static readonly schema = z
    .object({ search: z.string().trim().max(100).default(''), ...pagination })
    .strict();

  search!: string;
  page!: number;
  pageSize!: number;
}

/** Cadastro de cliente pelo gestor: nome, e-mail e telefone obrigatórios; sem senha nem papel. */
export class CreateClientDto {
  static readonly schema = z
    .object({
      ...schemas.profile.shape,
      email,
      birthDate: birthDate.optional(),
      notes: notes.optional(),
    })
    .strict();

  name!: string;
  phone!: string;
  email!: string;
  birthDate?: string;
  notes?: string;
}

/** Edição do cliente: qualquer subconjunto; `null` em data/anotações limpa o campo. */
export class UpdateClientDto {
  static readonly schema = z
    .object({
      name: schemas.profile.shape.name,
      phone: schemas.profile.shape.phone,
      email,
      birthDate: birthDate.nullable(),
      notes: notes.nullable(),
      active: z.boolean(),
    })
    .partial()
    .strict()
    .refine((value) => Object.keys(value).length > 0, 'Nada para atualizar.');

  name?: string;
  phone?: string;
  email?: string;
  birthDate?: string | null;
  notes?: string | null;
  active?: boolean;
}

export class CreatePaymentDto {
  static readonly schema = z
    .object({
      amountCents: z.number().int().min(1).max(2147483647),
      method: z.enum(['CASH', 'CARD', 'PIX', 'OTHER']),
      paidOn: birthDate,
      note: z.string().trim().max(500).optional(),
    })
    .strict();

  amountCents!: number;
  method!: 'CASH' | 'CARD' | 'PIX' | 'OTHER';
  paidOn!: string;
  note?: string;
}
