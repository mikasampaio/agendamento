import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { Configuration } from '../config/configuration';

const sessionPosts = new Set([
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/web/login',
  '/auth/web/refresh',
  '/auth/web/logout',
]);

@Injectable()
export class DemoGuard implements CanActivate {
  constructor(private readonly config: ConfigService<Configuration, true>) {}

  canActivate(context: ExecutionContext) {
    if (!this.config.get('app', { infer: true }).demoMode) return true;

    const request = context.switchToHttp().getRequest<Request>();
    const path = request.path.replace(/\/+$/, '');
    if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return true;
    if (request.method === 'POST' && sessionPosts.has(path)) return true;

    throw new ForbiddenException({
      code: 'DEMO_READ_ONLY',
      message:
        'Demonstração pública somente leitura. Para experimentar alterações, execute o projeto localmente conforme o README.',
    });
  }
}
