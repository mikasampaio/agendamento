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

test('encaixe do gestor: fora do expediente só na criação manual, com bloqueios valendo', async (t) => {
  const app = await NestFactory.create(AppModule, {
    logger: false,
    bodyParser: false,
    abortOnError: false,
  });
  const namespace = randomUUID();

  app.use((req, _res, next) => {
    Object.defineProperty(req, 'ip', { value: `manual-extra-${namespace}` });
    next();
  });

  configureApp(app);
  await app.listen(0, '127.0.0.1');

  const base = await app.getUrl();
  const db = app.get(Database);
  const password = 'Teste-encaixe-2026!';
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
          email: `extra-client-${namespace}@barbearia.test`,
          passwordHash,
          role: 'CLIENT',
          name: 'Cliente encaixe',
          phone: '11999990021',
        },
      }),
      db.user.create({
        data: {
          email: `extra-manager-${namespace}@barbearia.test`,
          passwordHash,
          role: 'MANAGER',
          managedUnits: { create: { unitId: 1 } },
          name: 'Gestor encaixe',
          phone: '11999990022',
        },
      }),
    ]);
    users.push(client.id, manager.id);

    const service = await db.service.create({
      data: {
        unitId: 1,
        name: 'Serviço encaixe',
        description: 'Teste',
        priceCents: 3000,
        durationMinutes: 30,
      },
    });
    serviceId = service.id;

    const professional = await db.professional.create({
      data: { unitId: 1, name: 'Profissional encaixe', bio: 'Teste' },
    });
    professionalId = professional.id;
    await db.professionalService.create({ data: { professionalId, serviceId } });

    const today = (await request('/availability/policy?unitId=1')).body.today;
    const dayOff = addDays(today, 2);
    const workday = new Date(`${addDays(today, 3)}T00:00:00Z`).getUTCDay();

    // Trabalha só no dia seguinte ao alvo, das 09:00 às 12:00 e 13:00 às 18:00: o alvo é folga.
    await db.weeklyScheduleInterval.createMany({
      data: [
        { professionalId, weekday: workday, startMinute: 9 * 60, endMinute: 12 * 60 },
        { professionalId, weekday: workday, startMinute: 13 * 60, endMinute: 18 * 60 },
      ],
    });
    await db.exceptionalBlock.create({
      data: {
        professionalId,
        date: new Date(`${dayOff}T00:00:00Z`),
        startMinute: 15 * 60,
        endMinute: 16 * 60,
        reason: 'Curso',
      },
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
    const access = mobile.body.accessToken;
    const query = new URLSearchParams({ serviceId, professionalId, date: dayOff });
    const appointment = (startAt) => ({
      serviceId,
      professionalId,
      startAt,
      expectedServiceName: service.name,
      expectedPriceCents: service.priceCents,
      expectedDurationMinutes: service.durationMinutes,
    });
    let slots;
    let extraId;

    await t.test('horários do gestor cobrem o dia e classificam habitual/encaixe', async () => {
      const response = await request(`/management/availability/slots?${query}`, { cookie });

      assert.equal(response.status, 200);
      slots = Object.fromEntries(response.body.slots.map((slot) => [slot.localTime, slot]));

      assert.equal(slots['10:00'].kind, 'USUAL');
      assert.equal(slots['20:00'].kind, 'EXTRA');
      assert.equal(slots['15:15'], undefined, 'bloqueio continua valendo');
      assert.equal(response.body.pricing.priceCents, 3000);

      const publicSlots = await request(`/availability/slots?${query}`);
      assert.equal(publicSlots.body.slots.length, 0, 'app do cliente não vê dia de folga');

      assert.equal(
        (await request(`/management/availability/slots?${query}`, { access })).status,
        403,
      );
    });

    await t.test('cliente não agenda na folga; gestor registra o encaixe', async () => {
      const byClient = await request('/appointments', {
        method: 'POST',
        access,
        key: randomUUID(),
        body: appointment(slots['10:00'].startAt),
      });

      assert.equal(byClient.status, 409);
      assert.equal(byClient.body.code, 'SLOT_UNAVAILABLE');

      const manual = await request('/management/appointments', {
        method: 'POST',
        cookie,
        withOrigin: true,
        key: randomUUID(),
        body: {
          ...appointment(slots['20:00'].startAt),
          customer: { kind: 'WALK_IN', name: 'Cliente hora extra', phone: '11988887777' },
        },
      });

      assert.equal(manual.status, 201, JSON.stringify(manual.body));
      assert.equal(manual.body.localTime, '20:00');
      extraId = manual.body.id;
    });

    await t.test('encaixe não passa por cima de bloqueio nem de outra reserva', async () => {
      const blocked = new Date(Date.parse(slots['14:00'].startAt) + 75 * 60_000).toISOString();

      for (const startAt of [blocked, slots['20:00'].startAt]) {
        const manual = await request('/management/appointments', {
          method: 'POST',
          cookie,
          withOrigin: true,
          key: randomUUID(),
          body: {
            ...appointment(startAt),
            customer: { kind: 'WALK_IN', name: 'Cliente conflito', phone: '11988887777' },
          },
        });

        assert.equal(manual.status, 409, startAt);
      }
    });

    await t.test(
      'gestor ajusta a duração: mantém preço, registra evento e respeita conflitos',
      async () => {
        const resize = (durationMinutes, key = randomUUID(), auth = { cookie, withOrigin: true }) =>
          request(`/management/appointments/${extraId}/duration`, {
            method: 'POST',
            ...auth,
            key,
            body: { durationMinutes },
          });

        const key = randomUUID();
        const longer = await resize(60, key);

        assert.equal(longer.status, 200, JSON.stringify(longer.body));
        assert.equal(longer.body.service.durationMinutes, 60);
        assert.equal(longer.body.service.priceCents, 3000);
        assert.equal(Date.parse(longer.body.endAt) - Date.parse(longer.body.startAt), 60 * 60_000);
        assert.equal(longer.body.events.at(-1).type, 'DURATION_CHANGED');

        const replay = await resize(60, key);
        assert.equal(replay.status, 200);
        assert.equal(
          await db.reservationEvent.count({
            where: { reservationId: extraId, type: 'DURATION_CHANGED' },
          }),
          1,
          'replay não duplica evento',
        );
        assert.equal((await resize(45, key)).status, 409, 'mesma chave com outro conteúdo');

        // Outra reserva às 21:30: estender até 22:00 encostaria nela.
        const neighbor = await request('/management/appointments', {
          method: 'POST',
          cookie,
          withOrigin: true,
          key: randomUUID(),
          body: {
            ...appointment(slots['21:30'].startAt),
            customer: { kind: 'WALK_IN', name: 'Cliente vizinho', phone: '11988887777' },
          },
        });
        assert.equal(neighbor.status, 201);
        assert.equal((await resize(120)).status, 409);
        assert.equal((await resize(90)).status, 200, 'termina exatamente quando a outra começa');

        assert.equal((await resize(10)).status, 400);
        assert.equal((await resize(30, randomUUID(), { access })).status, 403);

        await db.reservation.update({ where: { id: extraId }, data: { status: 'CANCELLED' } });
        assert.equal((await resize(30)).status, 409, 'somente confirmados');
      },
    );
  } finally {
    await db.idempotencyRecord.deleteMany({ where: { userId: { in: users } } });
    await db.reservationEvent.deleteMany({ where: { actorUserId: { in: users } } });
    if (professionalId) await db.reservation.deleteMany({ where: { professionalId } });
    if (professionalId) {
      await db.exceptionalBlock.deleteMany({ where: { professionalId } });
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
