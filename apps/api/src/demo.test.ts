import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type ExecutionContext, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { validateConfiguration } from './config/configuration';
import { DemoGuard } from './demo/demo.guard';

const context = (method: string, path: string) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ method, path }) }) }) as ExecutionContext;
const guard = (enabled: boolean) =>
  new DemoGuard(
    new ConfigService(
      validateConfiguration({
        DATABASE_URL: 'postgresql://local:local@localhost/agendamento_demo',
        DEMO_MODE: String(enabled),
      }),
    ),
  );

test('demo permite somente consultas e ciclo de sessão, bloqueia inclusive recuperação e perfil', () => {
  const readOnly = guard(true);
  for (const path of [
    '/auth/login',
    '/auth/web/login',
    '/auth/refresh',
    '/auth/web/refresh',
    '/auth/logout',
    '/auth/web/logout/',
  ]) {
    assert.equal(readOnly.canActivate(context('POST', path)), true);
  }
  for (const method of ['GET', 'HEAD', 'OPTIONS'])
    assert.equal(readOnly.canActivate(context(method, '/management/appointments')), true);
  for (const [method, path] of [
    ['POST', '/auth/register'],
    ['POST', '/auth/forgot-password'],
    ['POST', '/auth/reset-password'],
    ['PATCH', '/auth/me'],
    ['POST', '/management/appointments'],
    ['POST', '/appointments'],
    ['POST', '/appointments/id/cancel'],
    ['POST', '/appointments/id/reschedule'],
    ['POST', '/management/appointments/id/finish'],
    ['PATCH', '/management/catalog/services/id'],
    ['DELETE', '/management/catalog/professionals/id'],
    ['POST', '/auth/web/login/extra'],
  ]) {
    assert.throws(
      () => readOnly.canActivate(context(method, path)),
      (error) =>
        error instanceof ForbiddenException &&
        (error.getResponse() as { code: string }).code === 'DEMO_READ_ONLY',
    );
  }
});

test('demo desabilitada preserva escritas e deixa autorização aos guards de domínio', () => {
  assert.equal(guard(false).canActivate(context('POST', '/management/appointments')), true);
});
