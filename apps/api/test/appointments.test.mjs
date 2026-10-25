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

function nextDate(date) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 1);

  return value.toISOString().slice(0, 10);
}

test('agendamentos HTTP: concorrência, idempotência, snapshots e autorização', async () => {
  const app = await NestFactory.create(AppModule, {
    logger: false,
    bodyParser: false,
    abortOnError: false,
  });
  const namespace = randomUUID();

  app.use((req, _res, next) => {
    Object.defineProperty(req, 'ip', { value: `appointments-test-${namespace}` });
    next();
  });

  configureApp(app);
  await app.listen(0, '127.0.0.1');

  const base = await app.getUrl();
  const db = app.get(Database);
  const password = 'Teste-agendamentos-2026!';
  const users = [];
  const professionals = [];
  let serviceId;

  async function request(path, { body, method = 'GET', access, cookie, origin, key } = {}) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(access ? { Authorization: `Bearer ${access}` } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...(origin ? { Origin: origin } : {}),
        ...(key ? { 'Idempotency-Key': key } : {}),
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
    const [clientOne, clientTwo, manager] = await Promise.all([
      db.user.create({
        data: {
          email: `appointment-client-one-${namespace}@barbearia.test`,
          passwordHash,
          role: 'CLIENT',
          name: 'Cliente um',
          phone: '11999990001',
        },
      }),
      db.user.create({
        data: {
          email: `appointment-client-two-${namespace}@barbearia.test`,
          passwordHash,
          role: 'CLIENT',
          name: 'Cliente dois',
          phone: '11999990002',
        },
      }),
      db.user.create({
        data: {
          email: `appointment-manager-${namespace}@barbearia.test`,
          passwordHash,
          role: 'MANAGER',
          name: 'Gestor agenda',
          phone: '11999990003',
        },
      }),
    ]);
    users.push(clientOne.id, clientTwo.id, manager.id);

    const service = await db.service.create({
      data: {
        name: 'Serviço original',
        description: 'Teste de reserva',
        priceCents: 6100,
        durationMinutes: 45,
      },
    });
    serviceId = service.id;

    for (const name of ['Profissional um', 'Profissional dois']) {
      const professional = await db.professional.create({ data: { name, bio: 'Teste' } });
      professionals.push(professional.id);
      await db.professionalService.create({
        data: { professionalId: professional.id, serviceId: service.id },
      });
      await db.weeklyScheduleInterval.createMany({
        data: Array.from({ length: 7 }, (_, weekday) => ({
          professionalId: professional.id,
          weekday,
          startMinute: 8 * 60,
          endMinute: 18 * 60,
        })),
      });
    }

    const [loginOne, loginTwo] = await Promise.all([
      request('/auth/login', {
        method: 'POST',
        body: { email: clientOne.email, password },
      }),
      request('/auth/login', {
        method: 'POST',
        body: { email: clientTwo.email, password },
      }),
    ]);
    assert.equal(loginOne.status, 201);
    assert.equal(loginTwo.status, 201);
    const policy = await request('/availability/policy');
    const date = nextDate(policy.body.today);
    const slot = (hour, minute = 0) =>
      new Date(
        `${date}T${String(hour + 3).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00.000Z`,
      ).toISOString();
    const body = (professionalId, startAt) => ({
      serviceId: service.id,
      professionalId,
      startAt,
      expectedServiceName: service.name,
      expectedPriceCents: service.priceCents,
      expectedDurationMinutes: service.durationMinutes,
    });
    const create = (access, key, data) =>
      request('/appointments', { method: 'POST', access, key, body: data });

    await test('corpo manipulado não escolhe preço, proprietário ou status', async () => {
      const manipulated = await create(loginOne.body.accessToken, randomUUID(), {
        ...body(professionals[0], slot(8)),
        priceCents: 1,
        clientId: clientTwo.id,
        status: 'COMPLETED',
      });

      assert.equal(manipulated.status, 400);
      assert.equal(await db.reservation.count({ where: { clientId: clientOne.id } }), 0);
    });

    let firstReservation;

    await test('calcula dados no servidor, preserva snapshot e registra criação', async () => {
      const created = await create(
        loginOne.body.accessToken,
        `snapshot-${randomUUID()}`,
        body(professionals[0], slot(9)),
      );
      assert.equal(created.status, 201);
      assert.equal(created.body.status, 'CONFIRMED');
      assert.equal(created.body.service.name, 'Serviço original');
      assert.equal(created.body.service.priceCents, 6100);
      assert.equal(created.body.service.durationMinutes, 45);
      assert.equal(Date.parse(created.body.endAt) - Date.parse(created.body.startAt), 45 * 60_000);
      firstReservation = created.body;

      await db.service.update({
        where: { id: service.id },
        data: { name: 'Serviço alterado', priceCents: 9999, durationMinutes: 60 },
      });
      const detail = await request(`/appointments/${created.body.id}`, {
        access: loginOne.body.accessToken,
      });
      assert.equal(detail.body.service.name, 'Serviço original');
      assert.equal(detail.body.service.priceCents, 6100);
      assert.equal(detail.body.service.durationMinutes, 45);
      assert.equal(
        await db.reservationEvent.count({
          where: { reservationId: created.body.id, type: 'CREATED', actorUserId: clientOne.id },
        }),
        1,
      );

      await db.service.update({
        where: { id: service.id },
        data: { name: service.name, priceCents: service.priceCents, durationMinutes: 45 },
      });
    });

    await test('duas confirmações simultâneas geram somente uma reserva', async () => {
      const startAt = slot(11);
      const results = await Promise.all([
        create(
          loginOne.body.accessToken,
          `race-one-${randomUUID()}`,
          body(professionals[0], startAt),
        ),
        create(
          loginTwo.body.accessToken,
          `race-two-${randomUUID()}`,
          body(professionals[0], startAt),
        ),
      ]);

      assert.deepEqual(results.map(({ status }) => status).sort(), [201, 409]);
      assert.equal(
        await db.reservation.count({
          where: { professionalId: professionals[0], startAt: new Date(startAt) },
        }),
        1,
      );
    });

    await test('sobreposição parcial por profissional é rejeitada', async () => {
      const accepted = await create(
        loginOne.body.accessToken,
        `partial-base-${randomUUID()}`,
        body(professionals[0], slot(13)),
      );
      assert.equal(accepted.status, 201);
      const overlap = await create(
        loginTwo.body.accessToken,
        `partial-overlap-${randomUUID()}`,
        body(professionals[0], slot(13, 15)),
      );
      assert.equal(overlap.status, 409);
      assert.equal(overlap.body.code, 'SLOT_UNAVAILABLE');
    });

    await test('cliente não pode sobrepor reservas em profissionais diferentes', async () => {
      const accepted = await create(
        loginOne.body.accessToken,
        `client-base-${randomUUID()}`,
        body(professionals[0], slot(15)),
      );
      assert.equal(accepted.status, 201);
      const overlap = await create(
        loginOne.body.accessToken,
        `client-overlap-${randomUUID()}`,
        body(professionals[1], slot(15, 15)),
      );
      assert.equal(overlap.status, 409);
      assert.equal(overlap.body.code, 'CLIENT_TIME_CONFLICT');
    });

    await test('idempotência repete resultado, recupera tentativa e rejeita outro corpo', async () => {
      const key = `idempotency-${randomUUID()}`;
      const input = body(professionals[1], slot(16));
      const created = await create(loginOne.body.accessToken, key, input);
      const repeated = await create(loginOne.body.accessToken, key, input);
      const recovered = await request(`/appointments/attempts/${key}`, {
        access: loginOne.body.accessToken,
      });
      const changed = await create(
        loginOne.body.accessToken,
        key,
        body(professionals[1], slot(17)),
      );

      assert.equal(created.status, 201);
      assert.equal(repeated.status, 201);
      assert.equal(repeated.body.id, created.body.id);
      assert.equal(recovered.status, 200);
      assert.equal(recovered.body.id, created.body.id);
      assert.equal(changed.status, 409);
      assert.equal(changed.body.code, 'IDEMPOTENCY_KEY_REUSED');
      assert.equal(await db.reservation.count({ where: { id: created.body.id } }), 1);
    });

    await test('cliente não consulta reserva alheia e gestor consulta agenda e evento', async () => {
      const denied = await request(`/appointments/${firstReservation.id}`, {
        access: loginTwo.body.accessToken,
      });
      assert.equal(denied.status, 404);

      const origin = process.env.WEB_ORIGIN ?? 'http://localhost:3000';
      const managerLogin = await request('/auth/web/login', {
        method: 'POST',
        origin,
        body: { email: manager.email, password },
      });
      const cookie = managerLogin.cookies.map((item) => item.split(';')[0]).join('; ');
      const agenda = await request(
        `/management/appointments?date=${date}&professionalId=${professionals[0]}`,
        { cookie },
      );
      assert.equal(agenda.status, 200);
      assert.equal(
        agenda.body.appointments.every(
          (appointment) => appointment.professional.id === professionals[0],
        ),
        true,
      );
      const detail = await request(`/management/appointments/${firstReservation.id}`, { cookie });
      assert.equal(detail.status, 200);
      assert.equal(detail.body.client.id, clientOne.id);
      assert.equal(detail.body.events[0].type, 'CREATED');
    });

    const upcoming = await request('/appointments?scope=upcoming', {
      access: loginOne.body.accessToken,
    });
    const history = await request('/appointments?scope=history', {
      access: loginOne.body.accessToken,
    });
    assert.equal(upcoming.status, 200);
    assert.equal(upcoming.body.length > 0, true);
    assert.equal(history.status, 200);
    assert.deepEqual(history.body, []);
  } finally {
    await db.idempotencyRecord.deleteMany({ where: { userId: { in: users } } });
    await db.reservationEvent.deleteMany({ where: { actorUserId: { in: users } } });
    await db.reservation.deleteMany({ where: { clientId: { in: users } } });
    if (professionals.length) {
      await db.weeklyScheduleInterval.deleteMany({
        where: { professionalId: { in: professionals } },
      });
      await db.professionalService.deleteMany({ where: { professionalId: { in: professionals } } });
      await db.professional.deleteMany({ where: { id: { in: professionals } } });
    }
    if (serviceId) await db.service.deleteMany({ where: { id: serviceId } });
    if (users.length) {
      await db.session.deleteMany({ where: { userId: { in: users } } });
      await db.user.deleteMany({ where: { id: { in: users } } });
    }
    await app.close();
  }
});
