import { applyDecorators } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiOkResponse,
  ApiProperty,
  ApiSecurity,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { z } from 'zod';
import {
  ForgotPasswordDto,
  LoginDto,
  RefreshSessionDto,
  RegisterDto,
  ResetPasswordDto,
  UpdateProfileDto,
} from '../dto/auth.dto';
import { AUTH_SCHEMES } from './session-cookies';

// Request documentation comes from the same Zod schemas used by the HTTP handlers.
function AuthBody(dto: { schema: z.ZodType }) {
  return applyDecorators(
    ApiBody({
      schema: z.toJSONSchema(dto.schema, { io: 'input', target: 'openapi-3.0' }) as SchemaObject,
    }),
    ApiBadRequestResponse({
      description: 'Corpo inválido ou token de recuperação expirado/reutilizado.',
      type: MessageResponse,
    }),
  );
}
export class UserResponse {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'email' }) email!: string;
  @ApiProperty() name!: string;
  @ApiProperty() phone!: string;
  @ApiProperty({ enum: ['CLIENT', 'MANAGER', 'OWNER'] }) role!: string;
}
export class MessageResponse {
  @ApiProperty() message!: string;
}
export class WebSessionResponse {
  @ApiProperty({ type: UserResponse }) user!: UserResponse;
  @ApiProperty({ format: 'date-time' }) accessExpiresAt!: string;
}
export class MobileSessionResponse extends WebSessionResponse {
  @ApiProperty() accessToken!: string;
  @ApiProperty() refreshToken!: string;
  @ApiProperty({ format: 'date-time' }) expiresAt!: string;
}

export const sessionCookieHeaders = {
  'Set-Cookie': {
    description: 'Cookies HttpOnly de acesso e renovação. Logout expira ambos.',
    schema: { type: 'string' as const },
  },
};

export const retryAfterHeaders = {
  'Retry-After': {
    description: 'Segundos até poder tentar novamente após o bloqueio temporário.',
    schema: { type: 'integer' as const, minimum: 1 },
  },
};

const tooManyRequests = () =>
  ApiTooManyRequestsResponse({
    description: 'Limite de tentativas excedido.',
    headers: retryAfterHeaders,
  });

const requiredWebOrigin = () =>
  ApiHeader({
    name: 'Origin',
    required: true,
    description: 'Deve corresponder exatamente a WEB_ORIGIN.',
  });

export function AuthApi() {
  return applyDecorators(ApiTags('Autenticação'));
}

export function RegisterApi() {
  return applyDecorators(
    ApiConflictResponse({ description: 'Não foi possível cadastrar essa conta.' }),
    tooManyRequests(),
    AuthBody(RegisterDto),
    ApiCreatedResponse({ type: UserResponse }),
  );
}

export function MobileLoginApi() {
  return applyDecorators(
    tooManyRequests(),
    AuthBody(LoginDto),
    ApiCreatedResponse({ type: MobileSessionResponse }),
  );
}

export function WebLoginApi() {
  return applyDecorators(
    tooManyRequests(),
    AuthBody(LoginDto),
    ApiCreatedResponse({
      type: WebSessionResponse,
      headers: sessionCookieHeaders,
      description: 'Emite bar_access e bar_refresh em Set-Cookie; não retorna tokens no JSON.',
    }),
    ApiForbiddenResponse({ description: 'Origem não permitida.' }),
    requiredWebOrigin(),
  );
}

export function MobileRefreshApi() {
  return applyDecorators(
    tooManyRequests(),
    AuthBody(RefreshSessionDto),
    ApiCreatedResponse({ type: MobileSessionResponse }),
  );
}

export function WebRefreshApi() {
  return applyDecorators(
    ApiUnauthorizedResponse({ description: 'Refresh ausente, inválido ou expirado.' }),
    tooManyRequests(),
    ApiCookieAuth(AUTH_SCHEMES.refresh),
    ApiCreatedResponse({
      type: WebSessionResponse,
      headers: sessionCookieHeaders,
      description: 'Rotaciona os dois cookies de sessão.',
    }),
    ApiForbiddenResponse({ description: 'Origem não permitida.' }),
    requiredWebOrigin(),
  );
}

export function MobileLogoutApi() {
  return applyDecorators(
    AuthBody(RefreshSessionDto),
    ApiCreatedResponse({ type: MessageResponse }),
  );
}

export function WebLogoutApi() {
  return applyDecorators(
    ApiCookieAuth(AUTH_SCHEMES.refresh),
    ApiSecurity({}),
    ApiCreatedResponse({
      type: MessageResponse,
      description: 'Revoga a sessão e expira ambos os cookies. Idempotente mesmo sem cookie.',
      headers: sessionCookieHeaders,
    }),
    ApiForbiddenResponse({ description: 'Origem não permitida.' }),
    requiredWebOrigin(),
  );
}

export function ForgotPasswordApi() {
  return applyDecorators(
    tooManyRequests(),
    AuthBody(ForgotPasswordDto),
    ApiCreatedResponse({ type: MessageResponse }),
  );
}

export function ResetPasswordApi() {
  return applyDecorators(
    tooManyRequests(),
    AuthBody(ResetPasswordDto),
    ApiCreatedResponse({ type: MessageResponse }),
  );
}

export function CurrentUserApi() {
  return applyDecorators(
    ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' }),
    ApiBearerAuth(AUTH_SCHEMES.mobile),
    ApiCookieAuth(AUTH_SCHEMES.access),
    ApiOkResponse({ type: UserResponse }),
  );
}

export function UpdateProfileApi() {
  return applyDecorators(
    AuthBody(UpdateProfileDto),
    ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' }),
    ApiBearerAuth(AUTH_SCHEMES.mobile),
    ApiCookieAuth(AUTH_SCHEMES.access),
    ApiOkResponse({ type: UserResponse }),
    ApiForbiddenResponse({ description: 'Origem não permitida.' }),
    ApiHeader({
      name: 'Origin',
      required: false,
      description: 'Obrigatório para autenticação por cookie; não exigido para Bearer mobile.',
    }),
  );
}

export function ManagementApi() {
  return applyDecorators(
    ApiTags('Gestão'),
    ApiForbiddenResponse({ description: 'Acesso exclusivo do gestor.' }),
  );
}

export function ManagementCurrentUserApi() {
  return applyDecorators(
    ApiUnauthorizedResponse({ description: 'Sessão inválida ou expirada.' }),
    ApiBearerAuth(AUTH_SCHEMES.mobile),
    ApiCookieAuth(AUTH_SCHEMES.access),
    ApiOkResponse({ type: UserResponse }),
  );
}
