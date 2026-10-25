import { applyDecorators } from '@nestjs/common';
import { ApiBadRequestResponse, ApiBody, ApiProperty } from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import { z } from 'zod';

// Request documentation comes from the same Zod schemas used by the HTTP handlers.
export function AuthBody(dto: { schema: z.ZodType }) {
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
  @ApiProperty({ enum: ['CLIENT', 'MANAGER'] }) role!: string;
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
