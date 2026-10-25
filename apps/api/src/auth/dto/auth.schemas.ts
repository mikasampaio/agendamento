import { z } from 'zod';

const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(12, 'Use pelo menos 12 caracteres.').max(128);
const profile = {
  name: z.string().trim().min(2).max(100),
  phone: z
    .string()
    .trim()
    .min(8)
    .max(25)
    .regex(/^\+?[0-9 ()-]+$/)
    .refine((value) => {
      const digits = value.replace(/\D/g, '').length;
      return digits >= 8 && digits <= 15;
    }),
};
export const schemas = {
  register: z.object({ email, password, ...profile }).strict(),
  login: z.object({ email, password: z.string().min(1).max(128) }).strict(),
  forgot: z.object({ email }).strict(),
  reset: z.object({ token: z.string().regex(/^[a-f0-9]{64}$/), password }).strict(),
  refresh: z
    .object({
      refreshToken: z
        .string()
        .max(110)
        .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.[a-f0-9]{64}$/),
    })
    .strict(),
  profile: z.object(profile).strict(),
};
