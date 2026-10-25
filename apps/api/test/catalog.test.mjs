import 'dotenv/config';
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist/app.module.js';
import { hashPassword } from '../dist/auth/security/password.js';
import { configureApp } from '../dist/bootstrap.js';
import { Database } from '../dist/database.js';

const serviceInput = {
  name: 'Serviço teste',
  description: 'Descrição fictícia',
  priceCents: 4567,
  durationMinutes: 35,
  active: true,
};
const professionalInput = {
  name: 'Profissional teste',
  bio: 'Apresentação fictícia',
  active: true,
  serviceIds: [],
};

test('catálogo HTTP: permissão, projeções públicas e desativação sem exclusão', async (t) => {
  const app = await NestFactory.create(AppModule, {
    logger: false,
    bodyParser: false,
    abortOnError: false,
  });
  const namespace = randomUUID();

  app.use((req, _res, next) => {
    Object.defineProperty(req, 'ip', { value: `catalog-test-${namespace}` });
    next();
  });

  configureApp(app);
  await app.listen(0, '127.0.0.1');

  const base = await app.getUrl();
  const db = app.get(Database);
  const password = 'Teste-catalogo-2026!';
  const managerEmail = `catalog-manager-${namespace}@barbearia.test`;
  const clientEmail = `catalog-client-${namespace}@barbearia.test`;
  const serviceIds = [];
  const professionalIds = [];

  async function request(path, { body, method = 'GET', access, cookie, origin } = {}) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(access ? { Authorization: `Bearer ${access}` } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...(origin ? { Origin: origin } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    return {
      status: response.status,
      body: await response.json(),
      cookies: response.headers.getSetCookie(),
    };
  }

  try {
    const passwordHash = await hashPassword(password);

    await db.user.createMany({
      data: [
        {
          email: managerEmail,
          passwordHash,
          role: 'MANAGER',
          name: 'Gestor teste',
          phone: '11999990000',
        },
        {
          email: clientEmail,
          passwordHash,
          role: 'CLIENT',
          name: 'Cliente teste',
          phone: '11999990000',
        },
      ],
    });

    const web = await request('/auth/web/login', {
      method: 'POST',
      body: { email: managerEmail, password },
      origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000',
    });
    assert.equal(web.status, 201);
    const cookie = web.cookies.map((item) => item.split(';')[0]).join('; ');
    const origin = process.env.WEB_ORIGIN ?? 'http://localhost:3000';
    const client = await request('/auth/login', {
      method: 'POST',
      body: { email: clientEmail, password },
    });
    const admin = (path, body, method = 'POST') =>
      request(`/management/catalog/${path}`, { body, method, cookie, origin });

    await t.test('todas as operações de gestão rejeitam cliente e sessão ausente', async () => {
      const id = randomUUID();
      const operations = [
        ['services', 'GET'],
        ['services', 'POST', serviceInput],
        [`services/${id}`, 'PATCH', serviceInput],
        ['professionals', 'GET'],
        ['professionals', 'POST', professionalInput],
        [`professionals/${id}`, 'PATCH', professionalInput],
        ['establishment', 'GET'],
        [
          'establishment',
          'PATCH',
          { name: 'Teste', address: 'Rua teste', phone: '11999990000', timezone: 'UTC' },
        ],
      ];

      for (const [path, method, body] of operations) {
        assert.equal(
          (
            await request(`/management/catalog/${path}`, {
              method,
              body,
              access: client.body.accessToken,
            })
          ).status,
          403,
        );
        assert.equal((await request(`/management/catalog/${path}`, { method, body })).status, 401);
      }
    });

    await t.test('escritas por cookie exigem Origin correto e DTOs estritos', async () => {
      assert.equal(
        (
          await request('/management/catalog/services', {
            method: 'POST',
            body: serviceInput,
            cookie,
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await request('/management/catalog/services', {
            method: 'POST',
            body: serviceInput,
            cookie,
            origin: 'https://evil.invalid',
          })
        ).status,
        403,
      );

      for (const data of [
        { ...serviceInput, priceCents: 1.5 },
        { ...serviceInput, priceCents: -1 },
        { ...serviceInput, durationMinutes: 0 },
        { ...serviceInput, durationMinutes: 1441 },
        { ...serviceInput, priceCents: '4500' },
        { ...serviceInput, role: 'MANAGER' },
      ])
        assert.equal((await admin('services', data)).status, 400);

      assert.equal(
        (await admin('professionals', { ...professionalInput, serviceIds: [randomUUID()] })).status,
        400,
      );
      assert.equal(
        (
          await admin(
            'establishment',
            {
              name: 'Teste',
              address: 'Rua teste',
              phone: '11999990000',
              timezone: 'Fuso/Invalido',
            },
            'PATCH',
          )
        ).status,
        400,
      );
      assert.equal((await request('/catalog/services/not-a-uuid')).status, 400);
    });

    let service;
    let professional;

    await t.test(
      'gestor cria, edita e habilita; público recebe alterações e projeções mínimas',
      async () => {
        const created = await admin('services', serviceInput);
        assert.equal(created.status, 201);
        service = created.body;
        serviceIds.push(service.id);

        const updated = await admin(
          `services/${service.id}`,
          { ...serviceInput, priceCents: 5000, durationMinutes: 40, name: 'Serviço atualizado' },
          'PATCH',
        );
        assert.equal(updated.status, 200);
        service = updated.body;

        const result = await admin('professionals', {
          ...professionalInput,
          serviceIds: [service.id],
        });
        assert.equal(result.status, 201);
        professional = result.body;
        professionalIds.push(professional.id);

        const detail = await request(`/catalog/services/${service.id}`);
        assert.equal(detail.body.priceCents, 5000);
        assert.equal(detail.body.durationMinutes, 40);
        assert.deepEqual(
          Object.keys(detail.body).sort(),
          ['id', 'name', 'description', 'priceCents', 'durationMinutes'].sort(),
        );

        const list = await request(`/catalog/services/${service.id}/professionals`);
        assert.ok(list.body.some((item) => item.id === professional.id));
        assert.deepEqual(
          Object.keys(list.body.find((item) => item.id === professional.id)).sort(),
          ['id', 'name', 'bio'].sort(),
        );
        assert.equal(
          (await request(`/catalog/services/${service.id}/professionals/${professional.id}`))
            .status,
          200,
        );

        const unrelated = await admin('services', { ...serviceInput, name: 'Outro serviço' });
        serviceIds.push(unrelated.body.id);
        assert.equal(
          (await request(`/catalog/services/${unrelated.body.id}/professionals/${professional.id}`))
            .status,
          404,
        );
      },
    );

    await t.test(
      'inatividade de serviço ou profissional impede nova seleção e preserva vínculos',
      async () => {
        const { id: serviceId, ...serviceData } = service;
        const { id: professionalId, ...professionalData } = professional;
        const selectionPath = `/catalog/services/${serviceId}/professionals/${professionalId}`;

        assert.equal(
          (await admin(`services/${serviceId}`, { ...serviceData, active: false }, 'PATCH')).status,
          200,
        );
        assert.equal((await request(`/catalog/services/${serviceId}`)).status, 404);
        assert.equal((await request(`/catalog/services/${serviceId}/professionals`)).status, 404);
        assert.equal((await request(selectionPath)).status, 404);
        assert.equal(
          (await request('/catalog/services')).body.some((item) => item.id === serviceId),
          false,
        );
        assert.equal(
          (await db.service.findUniqueOrThrow({ where: { id: serviceId } })).active,
          false,
        );
        assert.equal(
          await db.professionalService.count({ where: { serviceId, professionalId } }),
          1,
        );

        await admin(`services/${serviceId}`, serviceData, 'PATCH');
        await admin(
          `professionals/${professionalId}`,
          { ...professionalData, active: false },
          'PATCH',
        );
        assert.equal((await request(selectionPath)).status, 404);
        assert.equal(
          (await request(`/catalog/services/${serviceId}/professionals`)).body.some(
            (item) => item.id === professionalId,
          ),
          false,
        );

        await admin(
          `professionals/${professionalId}`,
          { ...professionalData, active: true },
          'PATCH',
        );
        assert.equal((await request(selectionPath)).status, 200);
      },
    );

    await t.test(
      'retirar habilitação preserva registro e atualizações inválidas não deixam alterações parciais',
      async () => {
        const { id, ...data } = professional;

        assert.equal(
          (await admin(`professionals/${id}`, { ...data, serviceIds: [] }, 'PATCH')).status,
          200,
        );
        assert.equal(
          (await request(`/catalog/services/${service.id}/professionals/${id}`)).status,
          404,
        );
        const link = await db.professionalService.findUniqueOrThrow({
          where: { professionalId_serviceId: { professionalId: id, serviceId: service.id } },
        });
        assert.equal(link.enabled, false);

        assert.equal(
          (
            await admin(
              `professionals/${id}`,
              { ...data, name: 'Não deve salvar', serviceIds: [randomUUID()] },
              'PATCH',
            )
          ).status,
          400,
        );
        assert.equal((await db.professional.findUniqueOrThrow({ where: { id } })).name, data.name);

        await admin(`professionals/${id}`, data, 'PATCH');
        assert.equal(
          await db.professionalService.count({
            where: { professionalId: id, serviceId: service.id },
          }),
          1,
        );
        assert.equal(
          (await request(`/catalog/services/${service.id}/professionals/${id}`)).status,
          200,
        );
      },
    );

    await t.test(
      'edições concorrentes de habilitações não mesclam seleções de duas requisições',
      async () => {
        const { id, ...data } = professional;
        const choices = [[serviceIds[0]], [serviceIds[1]]];
        const results = await Promise.all(
          choices.map((serviceIds) =>
            admin(`professionals/${id}`, { ...data, serviceIds }, 'PATCH'),
          ),
        );
        assert.ok(results.every((result) => result.status === 200));

        const enabled = await db.professionalService.findMany({
          where: { professionalId: id, enabled: true },
        });
        assert.equal(enabled.length, 1);
        assert.ok(choices.some((ids) => ids[0] === enabled[0].serviceId));
      },
    );

    await t.test('unidade única: edição aparece publicamente sem campos internos', async () => {
      const original = await db.establishment.findUniqueOrThrow({ where: { id: 1 } });
      const { id: _id, ...data } = original;

      try {
        const updated = { ...data, name: 'Estabelecimento de teste', timezone: 'America/Manaus' };
        assert.equal((await admin('establishment', updated, 'PATCH')).status, 200);
        assert.deepEqual((await request('/catalog/establishment')).body, updated);
        assert.equal(await db.establishment.count(), 1);
        await assert.rejects(() => db.establishment.create({ data: { ...data, id: 2 } }));
      } finally {
        await db.establishment.update({ where: { id: 1 }, data });
      }
    });
  } finally {
    // Only fixtures created by this test are physically removed. Product endpoints never delete.
    await db.professionalService.deleteMany({ where: { professionalId: { in: professionalIds } } });
    await db.professional.deleteMany({ where: { id: { in: professionalIds } } });
    await db.service.deleteMany({ where: { id: { in: serviceIds } } });
    await db.user.deleteMany({ where: { email: { in: [managerEmail, clientEmail] } } });
    await app.close();
  }
});
