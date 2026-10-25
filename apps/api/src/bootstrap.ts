import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import express from 'express';
import type { Configuration } from './config/configuration';
import { SafeErrors } from './errors';
import { configureSwagger } from './swagger';

export function configureApp(app: INestApplication) {
  const config = app
    .get<ConfigService<Configuration, true>>(ConfigService)
    .getOrThrow('app', { infer: true });

  app.useGlobalFilters(new SafeErrors());
  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());
  // Never trust arbitrary X-Forwarded-For. Configure a trusted proxy deliberately on deployment.
  app.enableCors({ origin: config.webOrigin, credentials: true });
  app.use((_req: express.Request, res: express.Response, next: express.NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  configureSwagger(app);
}
