import 'dotenv/config';
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist-test/app.module.js';
import { hashPassword } from '../dist-test/auth/security/password.js';
import { configureApp } from '../dist-test/bootstrap.js';
import { Database } from '../dist-test/database.js';

test('demo HTTP: login permitido, dados protegidos e escritas bloqueadas sem efeitos', async () => {
  const app = await NestFactory.create(AppModule, {
    logger: false,
    bodyParser: false,
    abortOnError: false,
  });
  // Enable only this instance; environment validation/isolation has its own test.
  app.get(ConfigService).get('app').demoMode = true;
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const db = app.get(Database);
  const base = await app.getUrl();
  const namespace = randomUUID();
  const users = [];
  const password = 'Portfolio-test-2026!';
  async function request(path, method = 'GET', body, access) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000',
        ...(access ? { Authorization: `Bearer ${access}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: response.status, body: await response.json() };
  }
  try {
    for (const role of ['CLIENT', 'MANAGER'])
      users.push(
        await db.user.create({
          data: {
            email: `demo-${role.toLowerCase()}-${namespace}@barbearia.test`,
            name: 'Fictício',
            phone: '11000000000',
            role,
            passwordHash: await hashPassword(password),
          },
        }),
      );
    assert.deepEqual((await request('/demo/status')).body, { readOnly: true });
    assert.equal((await request('/management/me')).status, 401);
    const login = await request('/auth/login', 'POST', { email: users[0].email, password });
    assert.equal(login.status, 201);
    const access = login.body.accessToken;
    assert.equal((await request('/auth/me', 'GET', undefined, access)).status, 200);
    assert.equal((await request('/management/me', 'GET', undefined, access)).status, 403);
    assert.equal(
      (await request('/auth/web/login', 'POST', { email: users[1].email, password })).status,
      201,
    );
    const before = await db.user.findUniqueOrThrow({ where: { id: users[0].id } });
    for (const [path, method, body] of [
      [
        '/auth/register',
        'POST',
        {
          email: `blocked-${namespace}@barbearia.test`,
          password,
          name: 'Não criar',
          phone: '11000000000',
        },
      ],
      ['/auth/forgot-password', 'POST', { email: users[0].email }],
      ['/auth/reset-password', 'POST', {}],
      ['/auth/me', 'PATCH', { name: 'Não alterar' }],
      ['/appointments', 'POST', {}],
      ['/management/appointments', 'POST', {}],
      ['/management/catalog/services?unitId=1', 'POST', {}],
    ]) {
      const result = await request(path, method, body, access);
      assert.equal(result.status, 403, path);
      assert.equal(result.body.code, 'DEMO_READ_ONLY', path);
    }
    const after = await db.user.findUniqueOrThrow({ where: { id: users[0].id } });
    assert.equal(after.name, before.name);
    assert.equal(after.passwordHash, before.passwordHash);
    assert.equal(
      await db.user.count({ where: { email: `blocked-${namespace}@barbearia.test` } }),
      0,
    );
    assert.equal(await db.passwordReset.count({ where: { userId: users[0].id } }), 0);
  } finally {
    for (const user of users) {
      await db.session.deleteMany({ where: { userId: user.id } });
      await db.passwordReset.deleteMany({ where: { userId: user.id } });
      await db.user.delete({ where: { id: user.id } });
    }
    await app.close();
  }
});
