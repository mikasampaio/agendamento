import 'dotenv/config';
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist-test/app.module.js';
import { hashPassword } from '../dist-test/auth/security/password.js';
import { AvailabilityClock } from '../dist-test/availability/availability-clock.js';
import { configureApp } from '../dist-test/bootstrap.js';
import { Database } from '../dist-test/database.js';

// Use the compiled application and real PostgreSQL locks/constraints.
test('operação do gestor: balcão, agenda manual, encerramento e impactos de catálogo', async () => {
  const app = await NestFactory.create(AppModule, {
    logger: false,
    bodyParser: false,
    abortOnError: false,
  });
  const namespace = randomUUID();
  app.use((req, _res, next) => {
    Object.defineProperty(req, 'ip', { value: `operations-${namespace}` });
    next();
  });
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  const db = app.get(Database);
  const clock = app.get(AvailabilityClock);
  const realNow = clock.now.bind(clock);
  const date = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
  const instant = (hour) => `${date}T${String(hour).padStart(2, '0')}:00:00.000Z`;
  const beginning = new Date(instant(10));
  clock.now = () => beginning;
  const users = [];
  const professionals = [];
  let service;
  const origin = process.env.WEB_ORIGIN ?? 'http://localhost:3000';
  const password = 'Operacao-teste-2026!';

  async function request(
    path,
    { body, method = 'GET', access, cookie, key, requestOrigin = origin } = {},
  ) {
    const result = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(access ? { Authorization: `Bearer ${access}` } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
        ...(requestOrigin ? { Origin: requestOrigin } : {}),
        ...(key ? { 'Idempotency-Key': key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    return {
      status: result.status,
      body: await result.json(),
      cookies: result.headers.getSetCookie(),
    };
  }

  try {
    const passwordHash = await hashPassword(password);
    for (const role of ['CLIENT', 'CLIENT', 'MANAGER']) {
      users.push(
        await db.user.create({
          data: {
            name: `Operação ${namespace}`,
            email: `${role.toLowerCase()}-${users.length}-${namespace}@barbearia.test`,
            phone: '11999991234',
            passwordHash,
            role,
            ...(role === 'MANAGER' ? { managedUnits: { create: { unitId: 1 } } } : {}),
          },
        }),
      );
    }
    service = await db.service.create({
      data: {
        unitId: 1,
        name: 'Serviço operação',
        description: 'Fictício',
        priceCents: 4500,
        durationMinutes: 30,
      },
    });
    for (let index = 0; index < 2; index++) {
      const professional = await db.professional.create({
        data: { unitId: 1, name: `Operador ${namespace}`, bio: 'Fictício' },
      });
      professionals.push(professional);
      await db.professionalService.create({
        data: { professionalId: professional.id, serviceId: service.id },
      });
      await db.weeklyScheduleInterval.createMany({
        data: Array.from({ length: 7 }, (_, weekday) => ({
          professionalId: professional.id,
          weekday,
          startMinute: 0,
          endMinute: 1440,
        })),
      });
    }
    const logins = await Promise.all(
      users
        .slice(0, 2)
        .map((user) =>
          request('/auth/login', { method: 'POST', body: { email: user.email, password } }),
        ),
    );
    for (const login of logins) assert.equal(login.status, 201);

    const clientAccess = logins[0].body.accessToken;
    const secondAccess = logins[1].body.accessToken;
    const managerLogin = await request('/auth/web/login', {
      method: 'POST',
      body: { email: users[2].email, password },
    });
    assert.equal(managerLogin.status, 201);
    const cookie = managerLogin.cookies.map((value) => value.split(';')[0]).join('; ');
    const common = (hour, professional = 0) => ({
      serviceId: service.id,
      professionalId: professionals[professional].id,
      startAt: instant(hour),
      expectedServiceName: service.name,
      expectedPriceCents: service.priceCents,
      expectedDurationMinutes: service.durationMinutes,
    });
    const walkIn = { kind: 'WALK_IN', name: 'Contato sem conta', phone: users[0].phone };
    const registered = { kind: 'REGISTERED', clientId: users[0].id };
    const manual = (input, key = randomUUID()) =>
      request('/management/appointments', { method: 'POST', cookie, key, body: input });
    const finish = (id, status, key = randomUUID()) =>
      request(`/management/appointments/${id}/finish`, {
        method: 'POST',
        cookie,
        key,
        body: { status },
      });
    let counterReservation;
    let registeredReservation;

    await test('busca de clientes é restrita, mínima, paginada e não promove papéis', async () => {
      const search = await request(
        `/management/appointments/clients?search=${namespace}&page=1&pageSize=1`,
        { cookie },
      );
      assert.equal(search.status, 200);
      assert.equal(search.body.total, 2);
      assert.equal(search.body.clients.length, 1);
      assert.deepEqual(Object.keys(search.body.clients[0]).sort(), [
        'email',
        'id',
        'name',
        'phone',
      ]);
      const next = await request(
        `/management/appointments/clients?search=${namespace}&page=2&pageSize=1`,
        { cookie },
      );
      assert.notEqual(next.body.clients[0].id, search.body.clients[0].id);
      assert.equal(
        (await request('/management/appointments/clients?search=a', { cookie })).status,
        400,
      );
      assert.equal(
        (
          await request(`/management/appointments/clients?search=${namespace}`, {
            access: clientAccess,
          })
        ).status,
        403,
      );
    });

    await test('balcão com telefone de conta não cria usuário, vínculo ou acesso', async () => {
      const before = await db.user.count({ where: { phone: users[0].phone } });
      const key = randomUUID();
      const input = { ...common(12), customer: walkIn };
      const created = await manual(input, key);
      assert.equal(created.status, 201);
      counterReservation = created.body;
      assert.equal(created.body.client, null);
      assert.deepEqual(created.body.walkInContact, { name: walkIn.name, phone: walkIn.phone });
      assert.equal(await db.user.count({ where: { phone: users[0].phone } }), before);
      const persisted = await db.reservation.findUniqueOrThrow({ where: { id: created.body.id } });
      assert.equal(persisted.clientId, null);
      assert.equal(
        (await request(`/appointments/${created.body.id}`, { access: clientAccess })).status,
        404,
      );
      assert.equal(
        (await request(`/appointments/${created.body.id}`, { access: secondAccess })).status,
        404,
      );
      const repeated = await manual(input, key);
      assert.deepEqual(repeated.body, created.body);
      assert.equal(
        await db.reservationEvent.count({ where: { reservationId: created.body.id } }),
        1,
      );
      assert.equal(created.body.events[0].actorUserId, users[2].id);
      assert.equal(
        (await manual({ ...input, customer: { ...walkIn, clientId: users[0].id } })).status,
        400,
      );
      assert.equal(
        (await manual({ ...common(13), customer: { kind: 'REGISTERED', clientId: users[2].id } }))
          .status,
        404,
      );
    });

    await test('criação manual usa conta selecionada e não contorna conflito ou política do app', async () => {
      const created = await manual({ ...common(13), customer: registered });
      assert.equal(created.status, 201);
      registeredReservation = created.body;
      assert.equal(created.body.client.id, users[0].id);
      assert.equal(created.body.walkInContact, null);
      assert.equal(
        (await request(`/appointments/${created.body.id}`, { access: clientAccess })).status,
        200,
      );
      assert.equal(
        (await request(`/appointments/${created.body.id}`, { access: secondAccess })).status,
        404,
      );
      const customerConflict = await manual({ ...common(13, 1), customer: registered });
      assert.equal(customerConflict.status, 409);
      assert.equal(customerConflict.body.code, 'CLIENT_TIME_CONFLICT');
      const occupied = await request('/appointments', {
        method: 'POST',
        access: secondAccess,
        key: randomUUID(),
        body: common(12),
      });
      assert.equal(occupied.status, 409);
      assert.equal(occupied.body.code, 'SLOT_UNAVAILABLE');
      const tooSoon = await manual({ ...common(10), customer: walkIn });
      assert.equal(tooSoon.status, 409);
      const changedSnapshot = await manual({
        ...common(14),
        expectedPriceCents: 1,
        customer: walkIn,
      });
      assert.equal(changedSnapshot.status, 409);
      assert.equal(changedSnapshot.body.code, 'SERVICE_CHANGED');
      const simultaneous = await Promise.all([
        manual({ ...common(14), customer: walkIn }),
        request('/appointments', {
          method: 'POST',
          access: secondAccess,
          key: randomUUID(),
          body: common(14),
        }),
      ]);
      assert.deepEqual(simultaneous.map(({ status }) => status).sort(), [201, 409]);
      assert.equal(
        await db.reservation.count({
          where: { professionalId: professionals[0].id, startAt: new Date(instant(14)) },
        }),
        1,
      );
      const additional = await manual({ ...common(15), customer: walkIn });
      assert.equal(additional.status, 201);
      const withoutOrigin = await request('/management/appointments', {
        method: 'POST',
        cookie,
        requestOrigin: '',
        key: randomUUID(),
        body: { ...common(16), customer: walkIn },
      });
      assert.equal(withoutOrigin.status, 403);
    });

    await test('cliente não executa criação, encerramento ou consultas de gestão', async () => {
      for (const [path, method, body] of [
        ['/management/appointments', 'POST', { ...common(16), customer: registered }],
        [
          `/management/appointments/${registeredReservation.id}/finish`,
          'POST',
          { status: 'COMPLETED' },
        ],
        [`/management/appointments?unitId=1&date=${date}`, 'GET', undefined],
        ['/management/appointments/attention?unitId=1', 'GET', undefined],
      ]) {
        assert.equal(
          (await request(path, { method, body, access: clientAccess, key: randomUUID() })).status,
          403,
        );
        assert.equal((await request(path, { method, body, key: randomUUID() })).status, 401);
      }
    });

    await test('somente confirmados podem encerrar, exatamente a partir do início; finais são imutáveis', async () => {
      clock.now = () => new Date(Date.parse(counterReservation.startAt) - 1);
      for (const status of ['COMPLETED', 'NO_SHOW']) {
        const result = await finish(counterReservation.id, status);
        assert.equal(result.status, 409);
        assert.equal(result.body.code, 'APPOINTMENT_NOT_STARTED');
      }
      assert.equal(
        await db.reservationEvent.count({ where: { reservationId: counterReservation.id } }),
        1,
      );
      clock.now = () => new Date(counterReservation.startAt);
      const key = randomUUID();
      const complete = await finish(counterReservation.id, 'COMPLETED', key);
      assert.equal(complete.status, 200);
      assert.equal(complete.body.status, 'COMPLETED');
      assert.equal(complete.body.startAt, counterReservation.startAt);
      assert.equal(complete.body.endAt, counterReservation.endAt);
      assert.deepEqual((await finish(counterReservation.id, 'COMPLETED', key)).body, complete.body);
      assert.equal(
        (await finish(counterReservation.id, 'NO_SHOW', key)).body.code,
        'IDEMPOTENCY_KEY_REUSED',
      );
      assert.equal(complete.body.allowedActions.finish, false);
      const event = complete.body.events.find(({ type }) => type === 'COMPLETED');
      assert.equal(event.actorUserId, users[2].id);
      assert.equal(event.previousStatus, 'CONFIRMED');
      assert.equal(event.newStatus, 'COMPLETED');
      assert.ok(event.createdAt);
      for (const status of ['NO_SHOW', 'COMPLETED'])
        assert.equal((await finish(counterReservation.id, status)).status, 409);
      for (const action of ['cancel', 'reschedule']) {
        const body = {
          reason: 'Teste',
          ...(action === 'reschedule' ? { startAt: instant(17) } : {}),
        };
        assert.equal(
          (
            await request(`/management/appointments/${counterReservation.id}/${action}`, {
              method: 'POST',
              cookie,
              key: randomUUID(),
              body,
            })
          ).status,
          409,
        );
      }
      assert.equal(
        await db.reservationEvent.count({ where: { reservationId: counterReservation.id } }),
        2,
      );
      assert.equal((await finish(registeredReservation.id, 'CANCELLED')).status, 400);
      clock.now = () => new Date(registeredReservation.startAt);
      const race = await Promise.all([
        finish(registeredReservation.id, 'NO_SHOW'),
        finish(registeredReservation.id, 'COMPLETED'),
      ]);
      assert.deepEqual(race.map(({ status }) => status).sort(), [200, 409]);
      assert.equal(
        await db.reservationEvent.count({ where: { reservationId: registeredReservation.id } }),
        2,
      );
      assert.equal(
        (
          await request(`/appointments/${registeredReservation.id}/cancel`, {
            method: 'POST',
            access: clientAccess,
            key: randomUUID(),
            body: {},
          })
        ).status,
        409,
      );
      assert.equal(
        (
          await request(`/appointments/${registeredReservation.id}/reschedule`, {
            method: 'POST',
            access: clientAccess,
            key: randomUUID(),
            body: { startAt: instant(17) },
          })
        ).status,
        409,
      );
      // Final states retain their entire occupied interval, including the remaining duration.
      const stored = await db.reservation.findUniqueOrThrow({
        where: { id: registeredReservation.id },
      });
      assert.equal(stored.endAt.toISOString(), registeredReservation.endAt);
      clock.now = () => beginning;
      const finalStillOccupies = await manual({ ...common(12), customer: walkIn });
      assert.equal(finalStillOccupies.status, 409);
      assert.equal(finalStillOccupies.body.code, 'SLOT_UNAVAILABLE');
    });

    await test('filtro por estado/profissional/data e paginação têm ordem estável e limites', async () => {
      const path = `/management/appointments?unitId=1&date=${date}&professionalId=${professionals[0].id}&status=COMPLETED&pageSize=1`;
      const page = await request(path, { cookie });
      assert.equal(page.status, 200);
      assert.ok(page.body.total >= 1);
      assert.equal(page.body.appointments.length, 1);
      assert.equal(page.body.appointments[0].status, 'COMPLETED');
      assert.equal(page.body.appointments[0].professional.id, professionals[0].id);
      const second = await request(
        `/management/appointments?unitId=1&date=${date}&professionalId=${professionals[0].id}&page=2&pageSize=1`,
        { cookie },
      );
      const first = await request(
        `/management/appointments?unitId=1&date=${date}&professionalId=${professionals[0].id}&page=1&pageSize=1`,
        { cookie },
      );
      assert.notEqual(first.body.appointments[0].id, second.body.appointments[0].id);
      for (const query of ['page=0', 'pageSize=101', 'status=UNKNOWN', 'date=2026-02-30']) {
        assert.equal(
          (await request(`/management/appointments?unitId=1&date=${date}&${query}`, { cookie }))
            .status,
          400,
        );
      }
    });

    await test('desativar catálogo preserva reservas, sinaliza futuras e permite encerrar ou cancelar', async () => {
      const serviceInput = {
        name: service.name,
        description: service.description,
        priceCents: service.priceCents,
        durationMinutes: service.durationMinutes,
        active: false,
      };
      const disabled = await request(`/management/catalog/services/${service.id}`, {
        method: 'PATCH',
        cookie,
        body: serviceInput,
      });
      assert.equal(disabled.status, 200);
      const professionalInput = {
        name: professionals[0].name,
        bio: professionals[0].bio,
        active: false,
        serviceIds: [service.id],
      };
      assert.equal(
        (
          await request(`/management/catalog/professionals/${professionals[0].id}`, {
            method: 'PATCH',
            cookie,
            body: professionalInput,
          })
        ).status,
        200,
      );
      const preserved = await request(`/management/appointments/${registeredReservation.id}`, {
        cookie,
      });
      assert.equal(preserved.body.startAt, registeredReservation.startAt);
      assert.equal(preserved.body.service.priceCents, 4500);
      assert.deepEqual(preserved.body.catalogWarnings.sort(), [
        'PROFESSIONAL_INACTIVE',
        'SERVICE_INACTIVE',
      ]);
      const attention = await request('/management/appointments/attention?unitId=1&pageSize=1', {
        cookie,
      });
      assert.equal(attention.status, 200);
      assert.ok(attention.body.total >= 1);
      assert.equal(attention.body.appointments.length, 1);
      assert.equal(attention.body.appointments[0].status, 'CONFIRMED');
      const catalog = await request('/management/catalog/services?unitId=1', { cookie });
      assert.ok(catalog.body.find(({ id }) => id === service.id).futureReservationCount >= 1);
      assert.equal((await manual({ ...common(17), customer: walkIn })).status, 404);
      const pending = await db.reservation.findFirstOrThrow({
        where: {
          professionalId: professionals[0].id,
          status: 'CONFIRMED',
          startAt: { gt: beginning },
        },
      });
      const cancel = await request(`/management/appointments/${pending.id}/cancel`, {
        method: 'POST',
        cookie,
        key: randomUUID(),
        body: { reason: 'Ajuste por desativação' },
      });
      assert.equal(cancel.status, 200);
      assert.equal((await finish(pending.id, 'COMPLETED')).status, 409);
      const remaining = await db.reservation.findFirstOrThrow({
        where: { professionalId: professionals[0].id, status: 'CONFIRMED' },
      });
      clock.now = () => remaining.startAt;
      const closed = await finish(remaining.id, 'NO_SHOW');
      assert.equal(closed.status, 200);
      assert.equal(closed.body.status, 'NO_SHOW');
      clock.now = () => beginning;
    });
  } finally {
    clock.now = realNow;
    const ids = users.map(({ id }) => id);
    const professionalIds = professionals.map(({ id }) => id);
    await db.idempotencyRecord.deleteMany({ where: { userId: { in: ids } } });
    await db.reservationEvent.deleteMany({ where: { actorUserId: { in: ids } } });
    await db.reservation.deleteMany({ where: { professionalId: { in: professionalIds } } });
    await db.weeklyScheduleInterval.deleteMany({
      where: { professionalId: { in: professionalIds } },
    });
    await db.professionalService.deleteMany({ where: { professionalId: { in: professionalIds } } });
    await db.professional.deleteMany({ where: { id: { in: professionalIds } } });
    if (service) await db.service.delete({ where: { id: service.id } });
    await db.session.deleteMany({ where: { userId: { in: ids } } });
    await db.managerUnit.deleteMany({ where: { user: { id: { in: ids } } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await app.close();
  }
});
