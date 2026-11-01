import { z } from 'zod';

const port = z.coerce.number().int().min(1).max(65535);

const optionalText = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

const httpUrl = z
  .string()
  .url()
  .refine((value) => /^https?:\/\//.test(value), 'Use HTTP ou HTTPS.');

const origin = httpUrl.refine((value) => {
  try {
    return new URL(value).origin === value;
  } catch {
    return false;
  }
}, 'Use somente a origem, sem caminho, credenciais ou barra final.');

export const environmentSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DEMO_MODE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    HOST: z.string().trim().min(1).default('0.0.0.0'),
    PORT: port.default(3001),
    DATABASE_URL: z
      .string()
      .url()
      .refine((value) => /^postgres(ql)?:\/\//.test(value), 'Use PostgreSQL.'),
    WEB_ORIGIN: origin.default('http://localhost:3000'),
    PASSWORD_RESET_URL: httpUrl.optional(),
    SMTP_HOST: optionalText,
    SMTP_PORT: port.default(1025),
    SMTP_SECURE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    SMTP_USER: optionalText,
    SMTP_PASSWORD: z.preprocess(
      (value) => (value === '' ? undefined : value),
      z.string().min(1).optional(),
    ),
    MAIL_FROM: optionalText,
  })
  .superRefine((env, context) => {
    if (!!env.SMTP_USER !== !!env.SMTP_PASSWORD) {
      context.addIssue({
        code: 'custom',
        path: [env.SMTP_USER ? 'SMTP_PASSWORD' : 'SMTP_USER'],
        message: 'Configure usuário e senha SMTP em conjunto.',
      });
    }

    if (env.DEMO_MODE) {
      let dedicated = false;
      try {
        dedicated = /^agendamento_demo(?:_[a-z0-9_]+)?$/.test(
          decodeURIComponent(new URL(env.DATABASE_URL).pathname.slice(1)),
        );
      } catch {
        /* The DATABASE_URL validator reports malformed URLs. */
      }
      if (!dedicated)
        context.addIssue({
          code: 'custom',
          path: ['DATABASE_URL'],
          message: 'Use um banco dedicado à demonstração.',
        });
    }

    if (env.NODE_ENV !== 'production') return;

    for (const field of ['SMTP_HOST', 'MAIL_FROM', 'PASSWORD_RESET_URL'] as const) {
      if (!env[field])
        context.addIssue({ code: 'custom', path: [field], message: 'Obrigatória em produção.' });
    }

    for (const field of ['WEB_ORIGIN', 'PASSWORD_RESET_URL'] as const) {
      if (env[field] && !env[field].startsWith('https://'))
        context.addIssue({ code: 'custom', path: [field], message: 'Use HTTPS em produção.' });
    }
  });

export function validateEnvironment(input: Record<string, unknown>) {
  const result = environmentSchema.safeParse(input);

  if (!result.success) {
    const fields = [...new Set(result.error.issues.map((issue) => issue.path.join('.')))];
    // Report keys only. A validation error must never disclose a database URL or SMTP password.
    throw new Error(`Configuração inválida: ${fields.join(', ')}. Confira o .env e os exemplos.`);
  }

  return result.data;
}
