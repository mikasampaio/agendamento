import type { ThrottlerGenerateKeyFunction, ThrottlerModuleOptions } from '@nestjs/throttler';
import { hours, minutes } from '@nestjs/throttler';
import { schemas } from '../auth/dto/auth.schemas';
import { digest } from '../auth/security/crypto';
import { Database } from '../database';
import { PostgresThrottlerStorage } from './postgres-throttler.storage';

function normalizedEmail(body: unknown) {
  if (!body || typeof body !== 'object' || !('email' in body)) return undefined;
  const result = schemas.forgot.shape.email.safeParse(body.email);
  return result.success ? result.data : undefined;
}

function policy(scope: string, limit: number, ttl: number) {
  // Explicit scopes deliberately share counters between mobile and web handlers.
  const generateKey: ThrottlerGenerateKeyFunction = (_context, tracker) =>
    digest(`${scope}:${tracker}`);
  return { limit, ttl, blockDuration: ttl, generateKey };
}

export const AUTH_THROTTLES = {
  register: { ip: policy('auth:register:ip', 10, hours(1)) },
  login: {
    ip: policy('auth:login:ip', 50, minutes(15)),
    email: policy('auth:login:email', 10, minutes(15)),
  },
  forgot: {
    ip: policy('auth:forgot:ip', 10, hours(1)),
    email: policy('auth:forgot:email', 3, hours(1)),
  },
  reset: { ip: policy('auth:reset:ip', 20, minutes(15)) },
  refresh: { ip: policy('auth:refresh:ip', 120, minutes(15)) },
};

export function createThrottlerOptions(db: Database): ThrottlerModuleOptions {
  return {
    storage: new PostgresThrottlerStorage(db),
    errorMessage: 'Muitas tentativas. Aguarde antes de tentar novamente.',
    throttlers: [
      { name: 'ip', ttl: minutes(15), limit: 50 },
      {
        name: 'email',
        ttl: minutes(15),
        limit: 10,
        getTracker: (req) => normalizedEmail(req.body) ?? '',
        skipIf: (context) => !normalizedEmail(context.switchToHttp().getRequest().body),
      },
    ],
  };
}
