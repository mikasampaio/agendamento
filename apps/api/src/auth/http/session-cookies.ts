import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import type { Configuration } from '../../config/configuration';
import type { AuthSession } from '../auth.types';
import { schemas } from '../dto/auth.schemas';

export const SESSION_COOKIES = { access: 'bar_access', refresh: 'bar_refresh' } as const;

export const AUTH_SCHEMES = {
  access: 'accessCookie',
  refresh: 'refreshCookie',
  mobile: 'mobileBearer',
} as const;

export function credentials(req: Request) {
  const bearer = req.headers.authorization;

  if (bearer)
    return {
      access: bearer.startsWith('Bearer ') ? bearer.slice(7) : undefined,
      channel: 'MOBILE' as const,
    };

  const access = req.cookies?.[SESSION_COOKIES.access];

  return { access: typeof access === 'string' ? access : undefined, channel: 'WEB' as const };
}

export function refreshCookie(req: Request) {
  const result = schemas.refresh.safeParse({
    refreshToken: req.cookies?.[SESSION_COOKIES.refresh],
  });

  return result.success ? result.data.refreshToken : undefined;
}

@Injectable()
export class SessionCookies {
  private readonly options: CookieOptions;

  constructor(config: ConfigService<Configuration, true>) {
    this.options = {
      httpOnly: true,
      sameSite: 'strict',
      secure: config.getOrThrow('app', { infer: true }).production,
      path: '/',
    };
  }

  set(res: Response, session: AuthSession) {
    res.cookie(SESSION_COOKIES.access, session.accessToken, {
      ...this.options,
      expires: new Date(session.accessExpiresAt),
    });

    res.cookie(SESSION_COOKIES.refresh, session.refreshToken, {
      ...this.options,
      expires: new Date(session.expiresAt),
    });
  }

  clear(res: Response) {
    // Same path/security options as issuance; never include a future expires/maxAge on removal.
    res.clearCookie(SESSION_COOKIES.access, this.options);
    res.clearCookie(SESSION_COOKIES.refresh, this.options);
  }
}
