import 'reflect-metadata';
import { writeFile } from 'node:fs/promises';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist/app.module.js';
import { createApiDocument } from '../dist/swagger.js';

const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
try {
  await writeFile(
    new URL('../../../docs/openapi.json', import.meta.url),
    `${JSON.stringify(createApiDocument(app), null, 2)}\n`,
  );
  console.log('Contrato OpenAPI exportado de controllers e schemas da API.');
} finally {
  await app.close();
}
