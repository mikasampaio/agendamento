import 'reflect-metadata';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp } from './bootstrap';
import type { Configuration } from './config/configuration';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const config = app
    .get<ConfigService<Configuration, true>>(ConfigService)
    .getOrThrow('app', { infer: true });
  configureApp(app);

  app.enableShutdownHooks();

  await app.listen(config.port, config.host);
}

bootstrap().catch(() => {
  console.error('Falha ao iniciar API. Verifique configuração e conectividade.');
  process.exitCode = 1;
});
