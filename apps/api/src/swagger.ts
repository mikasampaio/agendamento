import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AUTH_SCHEMES, SESSION_COOKIES } from './auth/http/session-cookies';
import type { Configuration } from './config/configuration';

export function createApiDocument(app: INestApplication) {
  const options = new DocumentBuilder()
    .setTitle('Barbearia — autenticação')
    .setDescription(
      'Sessões opacas. Bearer no app; cookies HttpOnly no painel. ApiCookieAuth descreve segurança, mas não substitui a autenticação e os guards. Teste os fluxos com o painel/Postman; a UI é somente consulta.',
    )
    .setVersion('0.1.0')
    .addCookieAuth(SESSION_COOKIES.access, { type: 'apiKey', in: 'cookie' }, AUTH_SCHEMES.access)
    .addCookieAuth(SESSION_COOKIES.refresh, { type: 'apiKey', in: 'cookie' }, AUTH_SCHEMES.refresh)
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'OpaqueAccessToken' },
      AUTH_SCHEMES.mobile,
    )
    .build();
  return SwaggerModule.createDocument(app, options);
}

export function configureSwagger(app: INestApplication) {
  const config = app
    .get<ConfigService<Configuration, true>>(ConfigService)
    .getOrThrow('app', { infer: true });
  if (config.production) return;
  SwaggerModule.setup('docs', app, () => createApiDocument(app), {
    raw: ['json'],
    swaggerOptions: { supportedSubmitMethods: [], persistAuthorization: false },
  });
}
