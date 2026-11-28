import 'dotenv/config';
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist-test/app.module.js';
import { hashPassword } from '../dist-test/auth/security/password.js';
import { configureApp } from '../dist-test/bootstrap.js';
import { Database } from '../dist-test/database.js';

function addDays(date, days) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);

  return value.toISOString().slice(0, 10);
}

test('promoções: gestão, preço por data do atendimento e fotografia na reserva', async (t) => {
  const app = await NestFactory.create(AppModule, {
    logger: false,
    bodyParser: false,
    abortOnError: false,
  });
  const namespace = randomUUID();

  app.use((req, _res, next) => {
    Object.defineProperty(req, 'ip', { value: `promotions-test-${namespace}` });
    next();
  });

  configureApp(app);
  await app.listen(0, '127.0.0.1');

  const base = await app.getUrl();
  const db = app.get(Database);
  const password = 'Teste-promocoes-2026!';
  const origin = process.env.WEB_ORIGIN ?? 'http://localhost:3000';
  const users = [];
  let serviceId;
  let professionalId;

  async function request(path, { body, method = 'GET', access, cookie, key, withOrigin } = {}) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(access ? { Authorization: `Bearer ${access}` } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...(withOrigin ? { Origin: origin } : {}),
        ...(key ? { 'Idempotency-Key': key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();

    return {
      status: response.status,
      body: text ? JSON.parse(text) : null,
      cookies: response.headers.getSetCookie(),
    };
  }

  try {
    const passwordHash = await hashPassword(password);
    const [client, manager] = await Promise.all([
      db.user.create({
        data: {
          email: `promotion-client-${namespace}@barbearia.test`,
          passwordHash,
          role: 'CLIENT',
          name: 'Cliente promoção',
          phone: '11999990011',
        },
      }),
      db.user.create({
        data: {
          email: `promotion-manager-${namespace}@barbearia.test`,
          passwordHash,
          role: 'MANAGER',
          managedUnits: { create: { unitId: 1 } },
          name: 'Gestor promoção',
          phone: '11999990012',
        },
      }),
    ]);
    users.push(client.id, manager.id);

    const service = await db.service.create({
      data: {
        unitId: 1,
        name: 'Serviço promoção',
        description: 'Teste',
        priceCents: 5000,
        durationMinutes: 30,
      },
    });
    serviceId = service.id;

    const professional = await db.professional.create({
      data: { unitId: 1, name: 'Profissional promoção', bio: 'Teste' },
    });
    professionalId = professional.id;
    await db.professionalService.create({ data: { professionalId, serviceId } });
    await db.weeklyScheduleInterval.createMany({
      data: Array.from({ length: 7 }, (_, weekday) => ({
        professionalId,
        weekday,
        startMinute: 8 * 60,
        endMinute: 18 * 60,
      })),
    });

    const web = await request('/auth/web/login', {
      method: 'POST',
      body: { email: manager.email, password },
      withOrigin: true,
    });
    assert.equal(web.status, 201);
    const cookie = web.cookies.map((item) => item.split(';')[0]).join('; ');
    const mobile = await request('/auth/login', {
      method: 'POST',
      body: { email: client.email, password },
    });
    assert.equal(mobile.status, 201);
    const access = mobile.body.accessToken;

    // Listagens, criação e dados da unidade exigem `unitId`; rotas por ID derivam a unidade.
    const unitScoped = (path) =>
      /^(services|professionals|establishment(\/timezone)?)$/.test(path)
        ? `${path}?unitId=1`
        : path;
    const admin = (path, body, method = 'POST') =>
      request(`/management/catalog/${unitScoped(path)}`, {
        body,
        method,
        cookie,
        withOrigin: true,
      });
    const slots = (date) =>
      request(
        `/availability/slots?serviceId=${serviceId}&professionalId=${professionalId}&date=${date}`,
      );
    const book = (startAt, expectedPriceCents) =>
      request('/appointments', {
        method: 'POST',
        access,
        key: randomUUID(),
        body: {
          serviceId,
          professionalId,
          startAt,
          expectedServiceName: service.name,
          expectedPriceCents,
          expectedDurationMinutes: service.durationMinutes,
        },
      });

    const today = (await request('/availability/policy?unitId=1')).body.today;
    const promoStart = addDays(today, 1);
    const promoEnd = addDays(today, 2);
    const outside = addDays(today, 5);
    const promotion = { kind: 'PERCENT', value: 20, startDate: promoStart, endDate: promoEnd };
    let promotionId;

    await t.test(
      'gestor cria promoção; regras e sobreposição são validadas no servidor',
      async () => {
        const created = await admin(`services/${serviceId}/promotions`, promotion);

        assert.equal(created.status, 201);
        assert.deepEqual({ ...created.body, id: undefined }, { ...promotion, id: undefined });
        promotionId = created.body.id;

        const overlap = await admin(`services/${serviceId}/promotions`, {
          kind: 'AMOUNT',
          value: 500,
          startDate: promoEnd,
          endDate: addDays(promoEnd, 3),
        });
        assert.equal(overlap.status, 409);
        assert.equal(overlap.body.code, 'PROMOTION_OVERLAP');

        for (const invalid of [
          { ...promotion, value: 101 },
          { ...promotion, value: 0 },
          { ...promotion, startDate: promoEnd, endDate: promoStart },
          { ...promotion, startDate: '2026-02-30', endDate: '2026-03-01' },
          { ...promotion, kind: 'FREE' },
          { ...promotion, serviceId },
        ]) {
          assert.equal(
            (await admin(`services/${serviceId}/promotions`, invalid)).status,
            400,
            JSON.stringify(invalid),
          );
        }

        const past = await admin(`services/${serviceId}/promotions`, {
          ...promotion,
          startDate: addDays(today, -5),
          endDate: addDays(today, -1),
        });
        assert.equal(past.status, 400);

        assert.equal(
          (
            await request(`/management/catalog/services/${serviceId}/promotions`, {
              method: 'POST',
              access,
              body: promotion,
            })
          ).status,
          403,
        );
        assert.equal(
          (await admin(`services/${serviceId}/promotions/${randomUUID()}`, undefined, 'DELETE'))
            .status,
          404,
        );

        // Mesmo com a checagem da API contornada, o banco rejeita períodos sobrepostos.
        await assert.rejects(() =>
          db.servicePromotion.create({
            data: {
              serviceId,
              kind: 'AMOUNT',
              value: 100,
              startDate: new Date(`${promoStart}T00:00:00Z`),
              endDate: new Date(`${promoStart}T00:00:00Z`),
            },
          }),
        );
      },
    );

    await t.test('catálogo público e de gestão expõem a promoção vigente', async () => {
      const publicService = await request(`/catalog/services/${serviceId}`);

      assert.deepEqual(publicService.body.promotions, [promotion]);

      const managed = (await admin('services', undefined, 'GET')).body.find(
        (item) => item.id === serviceId,
      );
      assert.deepEqual(managed.promotions, [{ id: promotionId, ...promotion }]);
    });

    let discounted;

    await t.test('preço segue a data do atendimento e a reserva guarda o desconto', async () => {
      const inside = await slots(promoStart);
      const regular = await slots(outside);

      assert.deepEqual(inside.body.pricing, {
        listPriceCents: 5000,
        discountCents: 1000,
        priceCents: 4000,
        promotion,
      });
      assert.deepEqual(regular.body.pricing, {
        listPriceCents: 5000,
        discountCents: 0,
        priceCents: 5000,
        promotion: null,
      });

      const startAt = inside.body.slots[0].startAt;
      const stale = await book(startAt, 5000);

      assert.equal(stale.status, 409);
      assert.equal(stale.body.code, 'SERVICE_CHANGED');

      const created = await book(startAt, 4000);

      assert.equal(created.status, 201);
      assert.equal(created.body.service.priceCents, 4000);
      assert.equal(created.body.service.discountCents, 1000);
      assert.equal(created.body.service.listPriceCents, 5000);
      discounted = created.body;

      const stored = await db.reservation.findUniqueOrThrow({ where: { id: discounted.id } });
      assert.equal(stored.priceCents, 4000);
      assert.equal(stored.discountCents, 1000);
    });

    await t.test('reagendar fora do período mantém o preço confirmado', async () => {
      const target = (await slots(outside)).body.slots[2].startAt;
      const moved = await request(`/appointments/${discounted.id}/reschedule`, {
        method: 'POST',
        access,
        key: randomUUID(),
        body: { startAt: target },
      });

      assert.equal(moved.status, 200);
      assert.equal(moved.body.startAt, target);
      assert.equal(moved.body.service.priceCents, 4000);
      assert.equal(moved.body.service.discountCents, 1000);
    });

    await t.test('remover a promoção não altera reservas já confirmadas', async () => {
      assert.equal(
        (await admin(`services/${serviceId}/promotions/${promotionId}`, undefined, 'DELETE'))
          .status,
        204,
      );
      assert.equal((await slots(promoStart)).body.pricing.priceCents, 5000);

      const stored = await db.reservation.findUniqueOrThrow({ where: { id: discounted.id } });
      assert.equal(stored.priceCents, 4000);
      assert.equal(stored.discountCents, 1000);
    });

    await t.test('desconto fixo maior que o preço resulta em valor zero', async () => {
      const created = await admin(`services/${serviceId}/promotions`, {
        kind: 'AMOUNT',
        value: 9000,
        startDate: promoStart,
        endDate: promoStart,
      });
      assert.equal(created.status, 201);
      assert.deepEqual(
        { ...(await slots(promoStart)).body.pricing, promotion: undefined },
        { listPriceCents: 5000, discountCents: 5000, priceCents: 0, promotion: undefined },
      );
    });
  } finally {
    await db.idempotencyRecord.deleteMany({ where: { userId: { in: users } } });
    await db.reservationEvent.deleteMany({ where: { actorUserId: { in: users } } });
    await db.reservation.deleteMany({ where: { clientId: { in: users } } });
    if (serviceId) await db.servicePromotion.deleteMany({ where: { serviceId } });
    if (professionalId) {
      await db.weeklyScheduleInterval.deleteMany({ where: { professionalId } });
      await db.professionalService.deleteMany({ where: { professionalId } });
      await db.professional.deleteMany({ where: { id: professionalId } });
    }
    if (serviceId) await db.service.deleteMany({ where: { id: serviceId } });
    await db.session.deleteMany({ where: { userId: { in: users } } });
    await db.managerUnit.deleteMany({ where: { user: { id: { in: users } } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await app.close();
  }
});
