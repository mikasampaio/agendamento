import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { credentials } from '../../auth/http/session-cookies';
import { SessionsService } from '../../auth/sessions.service';

type AuthenticatedClientRequest = Request & { authenticatedClientId?: string };

@Injectable()
export class ClientGuard implements CanActivate {
  constructor(private readonly sessions: SessionsService) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedClientRequest>();
    const credential = credentials(request);
    const user = await this.sessions.authenticate(credential.access, credential.channel);

    if (user.role !== 'CLIENT') throw new ForbiddenException('Acesso exclusivo do cliente.');

    request.authenticatedClientId = user.id;

    return true;
  }
}

export const CurrentClientId = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const request = context.switchToHttp().getRequest<AuthenticatedClientRequest>();

  if (!request.authenticatedClientId) throw new Error('ClientGuard não foi executado.');

  return request.authenticatedClientId;
});
