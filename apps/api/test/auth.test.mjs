import 'dotenv/config';
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist-test/app.module.js';
import { digest } from '../dist-test/auth/security/crypto.js';
import { hashPassword } from '../dist-test/auth/security/password.js';
import { configureApp } from '../dist-test/bootstrap.js';
import { Database } from '../dist-test/database.js';
import { PostgresThrottlerStorage } from '../dist-test/rate-limit/postgres-throttler.storage.js';

test('autenticação HTTP com PostgreSQL real', async (t) => {
  const app = await NestFactory.create(AppModule, {
    logger: false,
    bodyParser: false,
    abortOnError: false,
  });
  const namespace = randomUUID();
  // Isolated limiter identity avoids interfering with a developer using localhost.
  app.use((req, _res, next) => {
    Object.defineProperty(req, 'ip', {
      value: `test-${namespace}-${req.headers['x-test-client'] ?? 'default'}`,
    });
    next();
  });
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  const db = app.get(Database);
  const email = `client-${namespace}@barbearia.test`;
  const managerEmail = `manager-${namespace}@barbearia.test`;
  const password = 'Senha-teste-segura-2026!';
  const origin = process.env.WEB_ORIGIN ?? 'http://localhost:3000';
  const call = async (
    path,
    body,
    { access, cookie, web = false, method = 'POST', originOverride, client, forwarded } = {},
  ) => {
    const res = await fetch(base + path, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(access ? { Authorization: `Bearer ${access}` } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...(client ? { 'X-Test-Client': client } : {}),
        ...(forwarded ? { 'X-Forwarded-For': forwarded } : {}),
        ...(web ? { Origin: originOverride ?? origin } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return {
      status: res.status,
      body: await res.json(),
      cookies: res.headers.getSetCookie(),
      cache: res.headers.get('cache-control'),
      retryAfter: res.headers.get('retry-after'),
    };
  };
  const cookieString = (cookies) => cookies.map((c) => c.split(';')[0]).join('; ');
  let first;
  let fresh;
  try {
    await t.test(
      'OpenAPI declara cookies e Bearer sem exigir sessão nas rotas públicas',
      async () => {
        const result = await call('/docs-json', undefined, { method: 'GET' });
        assert.equal(result.status, 200);
        const doc = result.body;
        assert.deepEqual(doc.components.securitySchemes.accessCookie, {
          type: 'apiKey',
          in: 'cookie',
          name: 'bar_access',
        });
        assert.deepEqual(doc.components.securitySchemes.refreshCookie, {
          type: 'apiKey',
          in: 'cookie',
          name: 'bar_refresh',
        });
        assert.equal(doc.components.securitySchemes.mobileBearer.scheme, 'bearer');
        assert.deepEqual(doc.paths['/auth/web/refresh'].post.security, [{ refreshCookie: [] }]);
        for (const path of ['/auth/me', '/management/me']) {
          assert.ok(
            doc.paths[path].get.security.some((requirement) => 'accessCookie' in requirement),
          );
          assert.ok(
            doc.paths[path].get.security.some((requirement) => 'mobileBearer' in requirement),
          );
        }
        for (const path of [
          '/auth/register',
          '/auth/login',
          '/auth/web/login',
          '/auth/forgot-password',
        ]) {
          assert.deepEqual(doc.paths[path].post.security ?? [], []);
        }
        const body =
          doc.paths['/auth/register'].post.requestBody.content['application/json'].schema;
        assert.equal(body.additionalProperties, false);
        assert.equal(body.properties.role, undefined);
        assert.ok(
          doc.paths['/auth/web/logout'].post.security.some(
            (requirement) => Object.keys(requirement).length === 0,
          ),
        );
      },
    );
    await t.test('configuração injetada preserva o snapshot validado', () => {
      const configuration = app.get(ConfigService);
      const appSettings = configuration.getOrThrow('app');
      const originalOrigin = process.env.WEB_ORIGIN;
      try {
        process.env.WEB_ORIGIN = 'https://alteracao-em-runtime.invalid';
        assert.equal(configuration.getOrThrow('app').webOrigin, appSettings.webOrigin);
        assert.equal(configuration.getOrThrow('database').url.startsWith('postgres'), true);
        assert.equal(typeof configuration.getOrThrow('mail').secure, 'boolean');
        assert.equal(configuration.get('WEB_ORIGIN'), undefined);
      } finally {
        if (originalOrigin === undefined) delete process.env.WEB_ORIGIN;
        else process.env.WEB_ORIGIN = originalOrigin;
      }
    });
    await t.test('DTOs validam corpos antes dos handlers sem aceitar campos extras', async () => {
      const invalidBodies = [
        ['/auth/register', { name: 'Teste', email, password, phone: 'abc' }],
        ['/auth/login', { email: `dto-${namespace}@barbearia.test`, password, role: 'MANAGER' }],
        ['/auth/login', null],
        ['/auth/forgot-password', { email: 'invalido' }],
        ['/auth/reset-password', { token: 'invalido', password }],
        ['/auth/refresh', { refreshToken: 'invalido' }],
        ['/auth/me', { name: 'Teste', phone: '11999990000', role: 'MANAGER' }],
      ];
      for (const [path, body] of invalidBodies) {
        const result = await call(path, body, {
          method: path === '/auth/me' ? 'PATCH' : 'POST',
          client: 'dto-validation',
        });
        assert.equal(result.status, 400, path);
        assert.equal(result.body.message.includes(password), false);
      }
    });
    await t.test('cadastro público não permite promoção; resposta não contém hash', async () => {
      const data = {
        name: 'Cliente teste',
        phone: '11999990000',
        email: ` ${email.toUpperCase()} `,
        password,
      };
      assert.equal((await call('/auth/register', { ...data, role: 'MANAGER' })).status, 400);
      const result = await call('/auth/register', data);
      assert.equal(result.status, 201);
      assert.equal(result.body.role, 'CLIENT');
      assert.equal(result.body.email, email);
      assert.equal(result.body.passwordHash, undefined);
      const stored = await db.user.findUniqueOrThrow({ where: { email } });
      assert.ok(stored.passwordHash.startsWith('$argon2id$'));
      assert.notEqual(stored.passwordHash, password);
      await db.user.create({
        data: {
          email: managerEmail,
          name: 'Gestor teste',
          phone: '11999990001',
          role: 'MANAGER',
          managedUnits: { create: { unitId: 1 } },
          passwordHash: await hashPassword(password),
        },
      });
    });
    await t.test('login migra scrypt legado somente após credenciais válidas', async () => {
      const legacy =
        'scrypt-v1$0123456789abcdef0123456789abcdef$adf307805f728ce5bdc5caf5fe50417d6a4a8cb11c351dca99c9d543ce9bd84a8faf57af492cd32134ac56808d18253fbf420ab9907e1146430d9ed45c29981f';
      await db.user.update({ where: { email }, data: { passwordHash: legacy } });
      assert.equal(
        (await call('/auth/login', { email, password: 'Senha-incorreta-2026!' })).status,
        401,
      );
      assert.equal((await db.user.findUniqueOrThrow({ where: { email } })).passwordHash, legacy);
      const login = await call('/auth/login', { email, password });
      assert.equal(login.status, 201);
      const migrated = await db.user.findUniqueOrThrow({ where: { email } });
      assert.ok(migrated.passwordHash.startsWith('$argon2id$'));
      assert.equal(
        (await call('/auth/me', undefined, { access: login.body.accessToken, method: 'GET' }))
          .status,
        200,
      );
      assert.equal((await call('/auth/login', { email, password })).status, 201);
      assert.equal(
        (await db.user.findUniqueOrThrow({ where: { email } })).passwordHash,
        migrated.passwordHash,
      );
    });
    await t.test('cliente não entra no painel e não acessa chamada de gestão', async () => {
      const result = await call('/auth/login', { email, password });
      assert.equal(result.status, 201);
      first = result.body;
      assert.equal(
        (await call('/management/me', undefined, { access: first.accessToken, method: 'GET' }))
          .status,
        403,
      );
      assert.equal((await call('/management/me', undefined, { method: 'GET' })).status, 401);
      assert.equal((await call('/auth/web/login', { email, password }, { web: true })).status, 401);
      assert.equal((await call('/auth/login', { email: managerEmail, password })).status, 401);
    });
    await t.test('perfil exige sessão e não aceita propriedade/papel/e-mail', async () => {
      const result = await call('/auth/me', undefined, {
        access: first.accessToken,
        method: 'GET',
      });
      assert.equal(result.status, 200);
      assert.equal(result.body.email, email);
      assert.equal(result.cache, 'no-store');
      assert.equal(
        (
          await call(
            '/auth/me',
            { name: 'Outro nome', phone: '11999990002', email: managerEmail },
            { access: first.accessToken, method: 'PATCH' },
          )
        ).status,
        400,
      );
      const changed = await call(
        '/auth/me',
        { name: 'Nome editado', phone: '11999990002' },
        { access: first.accessToken, method: 'PATCH' },
      );
      assert.equal(changed.status, 200);
      assert.equal(changed.body.name, 'Nome editado');
      assert.equal(
        (await call('/auth/me', undefined, { access: 'f'.repeat(64), method: 'GET' })).status,
        401,
      );
    });
    await t.test(
      'acesso expirado exige renovação; tokens antigos e replay são rejeitados',
      async () => {
        const id = first.refreshToken.split('.')[0];
        await db.session.update({ where: { id }, data: { accessExpiresAt: new Date(0) } });
        assert.equal(
          (await call('/auth/me', undefined, { access: first.accessToken, method: 'GET' })).status,
          401,
        );
        const result = await call('/auth/refresh', { refreshToken: first.refreshToken });
        assert.equal(result.status, 201);
        fresh = result.body;
        assert.notEqual(fresh.accessToken, first.accessToken);
        assert.notEqual(fresh.refreshToken, first.refreshToken);
        assert.equal(
          (await call('/auth/me', undefined, { access: first.accessToken, method: 'GET' })).status,
          401,
        );
        assert.equal(
          (await call('/auth/refresh', { refreshToken: first.refreshToken })).status,
          401,
        );
        assert.equal(
          (await call('/auth/me', undefined, { access: fresh.accessToken, method: 'GET' })).status,
          401,
        );
      },
    );
    await t.test(
      'expiração absoluta e logout revogam acesso e renovação imediatamente',
      async () => {
        const a = (await call('/auth/login', { email, password })).body;
        await db.session.update({
          where: { id: a.refreshToken.split('.')[0] },
          data: { expiresAt: new Date(0) },
        });
        assert.equal((await call('/auth/refresh', { refreshToken: a.refreshToken })).status, 401);
        assert.equal(
          (await call('/auth/me', undefined, { access: a.accessToken, method: 'GET' })).status,
          401,
        );
        const b = (await call('/auth/login', { email, password })).body;
        assert.equal((await call('/auth/logout', { refreshToken: b.refreshToken })).status, 201);
        assert.equal((await call('/auth/logout', { refreshToken: b.refreshToken })).status, 201);
        assert.equal(
          (await call('/auth/me', undefined, { access: b.accessToken, method: 'GET' })).status,
          401,
        );
        assert.equal((await call('/auth/refresh', { refreshToken: b.refreshToken })).status, 401);
        assert.equal(
          (await call('/auth/refresh', { refreshToken: `${randomUUID()}.${'e'.repeat(64)}` }))
            .status,
          401,
        );
      },
    );
    await t.test(
      'painel usa cookies HttpOnly e exige origem em operações que mudam sessão',
      async () => {
        assert.equal(
          (await call('/auth/web/login', { email: managerEmail, password })).status,
          403,
        );
        const missing = await call('/auth/web/refresh', undefined, { web: true });
        assert.equal(missing.status, 401);
        assert.equal(missing.cookies.length, 2);
        assert.ok(missing.cookies.every((value) => value.includes('Expires=Thu, 01 Jan 1970')));
        const malformed = await call('/auth/web/refresh', undefined, {
          web: true,
          cookie: 'bar_refresh=invalid',
        });
        assert.equal(malformed.status, 401);
        assert.equal(malformed.cookies.length, 2);
        const login = await call(
          '/auth/web/login',
          { email: managerEmail, password },
          { web: true },
        );
        assert.equal(login.status, 201);
        assert.equal(login.body.accessToken, undefined);
        assert.equal(login.body.refreshToken, undefined);
        assert.equal(login.cookies.length, 2);
        assert.ok(login.cookies.every((value) => value.includes('Path=/')));
        assert.ok(
          login.cookies.every((c) => c.includes('HttpOnly') && c.includes('SameSite=Strict')),
        );
        let cookie = cookieString(login.cookies);
        assert.equal(
          (await call('/management/me', undefined, { cookie, method: 'GET' })).status,
          200,
        );
        assert.equal(
          (
            await call('/auth/web/refresh', undefined, {
              cookie,
              web: true,
              originOverride: 'https://attacker.test',
            })
          ).status,
          403,
        );
        const renewal = await call('/auth/web/refresh', undefined, { cookie, web: true });
        assert.equal(renewal.status, 201);
        assert.equal(renewal.cookies.length, 2);
        assert.ok(
          renewal.cookies.every(
            (value) =>
              value.includes('HttpOnly') &&
              value.includes('SameSite=Strict') &&
              value.includes('Path=/'),
          ),
        );
        assert.ok(cookieString(renewal.cookies) !== cookie, 'A renovação deve trocar os cookies.');
        cookie = cookieString(renewal.cookies);
        const logout = await call('/auth/web/logout', undefined, { cookie, web: true });
        assert.equal(logout.status, 201);
        assert.ok(logout.cookies.every((c) => c.includes('Expires=Thu, 01 Jan 1970')));
        assert.equal(
          (await call('/management/me', undefined, { cookie, method: 'GET' })).status,
          401,
        );
      },
    );
    await t.test(
      'SMTP entrega no Mailpit; recuperação expira, é atômica e invalida todas as sessões',
      async () => {
        const before = (await call('/auth/login', { email, password })).body;
        const forgot = await call('/auth/forgot-password', { email });
        assert.equal(forgot.status, 201);
        const unknown = await call('/auth/forgot-password', {
          email: `unknown-${namespace}@barbearia.test`,
        });
        assert.deepEqual(unknown.body, forgot.body);
        const mailpit = process.env.MAILPIT_TEST_URL ?? 'http://127.0.0.1:8025';
        const messages = await (await fetch(`${mailpit}/api/v1/messages`)).json();
        const message = messages.messages.find((m) =>
          m.To.some((recipient) => recipient.Address === email),
        );
        assert.ok(message, 'E-mail de recuperação deve estar no SMTP local');
        const detail = await (await fetch(`${mailpit}/api/v1/message/${message.ID}`)).json();
        let resetToken = /token=([a-f0-9]{64})/.exec(detail.Text)?.[1];
        assert.ok(resetToken);
        const resetRow = await db.passwordReset.findFirstOrThrow({
          where: { user: { email }, usedAt: null },
        });
        assert.notEqual(resetRow.tokenHash, resetToken);
        await db.passwordReset.update({
          where: { id: resetRow.id },
          data: { expiresAt: new Date(0) },
        });
        assert.equal(
          (
            await call('/auth/reset-password', {
              token: resetToken,
              password: 'Outra-senha-segura-2026!',
            })
          ).status,
          400,
        );
        assert.equal(
          (
            await call('/auth/reset-password', {
              token: 'f'.repeat(64),
              password: 'Outra-senha-segura-2026!',
            })
          ).status,
          400,
        );
        await call('/auth/forgot-password', { email });
        const latest = await (await fetch(`${mailpit}/api/v1/messages`)).json();
        const newest = latest.messages.find((m) =>
          m.To.some((recipient) => recipient.Address === email),
        );
        const newestDetail = await (await fetch(`${mailpit}/api/v1/message/${newest.ID}`)).json();
        resetToken = /token=([a-f0-9]{64})/.exec(newestDetail.Text)?.[1];
        assert.ok(resetToken);
        const concurrent = await Promise.all([
          call('/auth/reset-password', { token: resetToken, password: 'Outra-senha-segura-2026!' }),
          call('/auth/reset-password', { token: resetToken, password: 'Outra-senha-segura-2026!' }),
        ]);
        assert.deepEqual(concurrent.map((r) => r.status).sort(), [201, 400]);
        assert.equal(
          (await call('/auth/reset-password', { token: resetToken, password })).status,
          400,
        );
        assert.equal(
          (await call('/auth/me', undefined, { access: before.accessToken, method: 'GET' })).status,
          401,
        );
        assert.equal(
          (await call('/auth/refresh', { refreshToken: before.refreshToken })).status,
          401,
        );
        assert.equal((await call('/auth/login', { email, password })).status, 401);
        assert.equal(
          (await call('/auth/login', { email, password: 'Outra-senha-segura-2026!' })).status,
          201,
        );
      },
    );
    await t.test(
      'contadores persistem entre storages e são atômicos em requisições concorrentes',
      async () => {
        const firstStorage = new PostgresThrottlerStorage(db);
        const secondStorage = new PostgresThrottlerStorage(db);
        const key = digest(`storage-${namespace}`);
        try {
          const results = await Promise.all(
            Array.from({ length: 20 }, (_, index) =>
              (index % 2 ? firstStorage : secondStorage).increment(key, 60_000, 5, 30_000, 'ip'),
            ),
          );
          assert.equal(results.filter((result) => !result.isBlocked).length, 5);
          assert.equal(results.filter((result) => result.isBlocked).length, 15);
          assert.ok(
            results
              .filter((result) => result.isBlocked)
              .every((result) => result.timeToBlockExpire > 0),
          );
          const before = await db.rateBucket.findUniqueOrThrow({ where: { key } });
          const restarted = new PostgresThrottlerStorage(db);
          assert.equal((await restarted.increment(key, 60_000, 5, 30_000, 'ip')).isBlocked, true);
          const after = await db.rateBucket.findUniqueOrThrow({ where: { key } });
          assert.equal(
            after.expiresAt.getTime(),
            before.expiresAt.getTime(),
            'Tentativa bloqueada não prolonga o bloqueio.',
          );
          await db.rateBucket.update({ where: { key }, data: { expiresAt: new Date(0) } });
          const reset = await restarted.increment(key, 60_000, 5, 30_000, 'ip');
          assert.equal(reset.isBlocked, false);
          assert.equal(reset.totalHits, 1);
        } finally {
          await db.rateBucket.deleteMany({ where: { key } });
        }
      },
    );
    await t.test(
      'login compartilha limite por e-mail entre app, painel e IPs diferentes',
      async () => {
        const shared = `shared-${namespace}@barbearia.test`;
        for (let i = 0; i < 10; i++) {
          const web = i % 2 === 0;
          const result = await call(
            web ? '/auth/web/login' : '/auth/login',
            { email: i % 2 ? ` ${shared.toUpperCase()} ` : shared, password },
            { web, client: `shared-${i}` },
          );
          assert.equal(result.status, 401);
        }
        const blocked = await call(
          '/auth/login',
          { email: shared, password },
          { client: 'shared-overflow' },
        );
        assert.equal(blocked.status, 429);
        assert.ok(Number(blocked.retryAfter) > 0);
        assert.ok(!JSON.stringify(blocked.body).includes(shared));
      },
    );
    await t.test(
      'limite por IP inclui corpos inválidos e ignora X-Forwarded-For não confiável',
      async () => {
        assert.equal(app.getHttpAdapter().getInstance().get('trust proxy'), false);
        for (let i = 0; i < 50; i++) {
          assert.equal(
            (await call('/auth/login', {}, { client: 'ip-limit', forwarded: `203.0.113.${i + 1}` }))
              .status,
            400,
          );
        }
        const blocked = await call(
          '/auth/web/login',
          {},
          { web: true, client: 'ip-limit', forwarded: '198.51.100.99' },
        );
        assert.equal(blocked.status, 429);
        assert.ok(Number(blocked.retryAfter) > 0);
      },
    );
    await t.test('tentativas excessivas por identidade são bloqueadas', async () => {
      const missing = `rate-${namespace}@barbearia.test`;
      for (let i = 0; i < 10; i++)
        assert.equal((await call('/auth/login', { email: missing, password })).status, 401);
      assert.equal((await call('/auth/login', { email: missing, password })).status, 429);
      for (let i = 0; i < 3; i++)
        assert.equal((await call('/auth/forgot-password', { email: missing })).status, 201);
      assert.equal((await call('/auth/forgot-password', { email: missing })).status, 429);
    });
  } finally {
    await db.managerUnit.deleteMany({ where: { user: { email: { in: [email, managerEmail] } } } });
    await db.user.deleteMany({ where: { email: { in: [email, managerEmail] } } });
    await app.close();
  }
});
