import { validateEnvironment } from './environment.schema';

// Called once by ConfigModule during initialization. Consumers receive typed groups via DI.
export function validateConfiguration(input: Record<string, unknown>) {
  const env = validateEnvironment(input);
  const production = env.NODE_ENV === 'production';
  return {
    app: {
      environment: env.NODE_ENV,
      production,
      demoMode: env.DEMO_MODE,
      host: env.HOST,
      port: env.PORT,
      webOrigin: env.WEB_ORIGIN,
    },
    database: { url: env.DATABASE_URL },
    mail: {
      host: env.SMTP_HOST ?? '127.0.0.1',
      port: env.SMTP_PORT,
      secure: env.SMTP_SECURE,
      requireTls: production && !env.SMTP_SECURE,
      user: env.SMTP_USER,
      password: env.SMTP_PASSWORD,
      from: env.MAIL_FROM ?? 'Barbearia Local <noreply@barbearia.test>',
      passwordResetUrl: env.PASSWORD_RESET_URL ?? 'http://localhost:3000/reset-password',
    },
  };
}
export type Configuration = ReturnType<typeof validateConfiguration>;
