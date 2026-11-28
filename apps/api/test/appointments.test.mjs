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
          managedUnits: { create: { unitId: 1 } },
          name: 'Gestor agenda',
          phone: '11999990003',
        },
      }),
    ]);
    users.push(clientOne.id, clientTwo.id, manager.id);

    const service = await db.service.create({
      data: {
        unitId: 1,
        name: 'Serviço original',
        description: 'Teste de reserva',
        priceCents: 6100,
        durationMinutes: 45,
      },
    });
    serviceId = service.id;

    for (const name of ['Profissional um', 'Profissional dois']) {
      const professional = await db.professional.create({
        data: { unitId: 1, name, bio: 'Teste' },
      });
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
    const policy = await request('/availability/policy?unitId=1');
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
        `/management/appointments?unitId=1&date=${date}&professionalId=${professionals[0]}`,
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
    const change = (access, id, action, data = {}, key = randomUUID()) =>
      request(`/appointments/${id}/${action}`, { access, method: 'POST', body: data, key });
    const futureSlot = (hour, days = 1) =>
      new Date(Date.parse(slot(hour)) + days * 86_400_000).toISOString();
    const availabilityClock = app.get(
      (await import('../dist-test/availability/availability-clock.js')).AvailabilityClock,
    );
    const actualNow = availabilityClock.now.bind(availabilityClock);

    await test('reagendamento ocupado preserva original e duração; cliente não altera reserva alheia', async () => {
      const original = await create(
        loginOne.body.accessToken,
        randomUUID(),
        body(professionals[0], futureSlot(8)),
      );
      const occupied = await create(
        loginTwo.body.accessToken,
        randomUUID(),
        body(professionals[0], futureSlot(10)),
      );
      assert.equal(original.status, 201);
      assert.equal(occupied.status, 201);

      for (const action of ['cancel', 'reschedule']) {
        const denied = await change(
          loginTwo.body.accessToken,
          original.body.id,
          action,
          action === 'reschedule' ? { startAt: futureSlot(12) } : {},
        );
        assert.equal(denied.status, 404);
      }
      const hiddenSlots = await request(
        `/appointments/${original.body.id}/slots?date=${futureSlot(12).slice(0, 10)}`,
        { access: loginTwo.body.accessToken },
      );
      assert.equal(hiddenSlots.status, 404);

      const conflict = await change(loginOne.body.accessToken, original.body.id, 'reschedule', {
        startAt: occupied.body.startAt,
      });
      assert.equal(conflict.status, 409);
      assert.equal(conflict.body.code, 'SLOT_UNAVAILABLE');
      const unchanged = await db.reservation.findUniqueOrThrow({ where: { id: original.body.id } });
      assert.equal(unchanged.startAt.toISOString(), original.body.startAt);
      assert.equal(await db.reservationEvent.count({ where: { reservationId: unchanged.id } }), 1);

      await db.service.update({ where: { id: service.id }, data: { durationMinutes: 60 } });
      const keys = [randomUUID(), randomUUID()];
      const candidates = [original.body, occupied.body];
      const logins = [loginOne, loginTwo];
      const results = await Promise.all(
        candidates.map((reservation, index) =>
          change(
            logins[index].body.accessToken,
            reservation.id,
            'reschedule',
            { startAt: futureSlot(12) },
            keys[index],
          ),
        ),
      );
      assert.deepEqual(results.map(({ status }) => status).sort(), [200, 409]);
      const winnerIndex = results.findIndex(({ status }) => status === 200);
      const loserIndex = 1 - winnerIndex;
      const winner = results[winnerIndex].body;
      assert.equal(winner.service.durationMinutes, 45);
      assert.equal(Date.parse(winner.endAt) - Date.parse(winner.startAt), 45 * 60_000);
      const loser = await db.reservation.findUniqueOrThrow({
        where: { id: candidates[loserIndex].id },
      });
      assert.equal(loser.startAt.toISOString(), candidates[loserIndex].startAt);
      assert.equal(
        await db.reservation.count({
          where: {
            professionalId: professionals[0],
            startAt: new Date(futureSlot(12)),
            status: 'CONFIRMED',
          },
        }),
        1,
      );

      const slots = await request(
        `/appointments/${winner.id}/slots?date=${futureSlot(12).slice(0, 10)}`,
        { access: logins[winnerIndex].body.accessToken },
      );
      assert.equal(slots.status, 200);
      assert.equal(slots.body.durationMinutes, 45);
      assert.equal(
        slots.body.slots.some(({ startAt }) => startAt === winner.startAt),
        true,
      );

      const key = randomUUID();
      const cancellations = await Promise.all(
        [1, 2].map(() =>
          change(logins[winnerIndex].body.accessToken, winner.id, 'cancel', {}, key),
        ),
      );
      assert.deepEqual(
        cancellations.map(({ status }) => status),
        [200, 200],
      );
      assert.equal(
        (await change(logins[winnerIndex].body.accessToken, winner.id, 'cancel')).status,
        200,
      );
      assert.equal(
        await db.reservationEvent.count({ where: { reservationId: winner.id, type: 'CANCELLED' } }),
        1,
      );
      assert.equal(
        await db.reservationEvent.count({
          where: { reservationId: winner.id, type: 'RESCHEDULED' },
        }),
        1,
      );

      const replay = await change(
        logins[winnerIndex].body.accessToken,
        winner.id,
        'reschedule',
        { startAt: futureSlot(12) },
        keys[winnerIndex],
      );
      assert.equal(replay.status, 200);
      assert.deepEqual(replay.body, winner);
      const reused = await change(
        logins[winnerIndex].body.accessToken,
        winner.id,
        'reschedule',
        { startAt: futureSlot(13) },
        keys[winnerIndex],
      );
      assert.equal(reused.status, 409);
      assert.equal(reused.body.code, 'IDEMPOTENCY_KEY_REUSED');

      const released = await request(
        `/availability/slots?serviceId=${service.id}&professionalId=${professionals[0]}&date=${futureSlot(12).slice(0, 10)}`,
      );
      assert.equal(
        released.body.slots.some(({ startAt }) => startAt === winner.startAt),
        true,
      );
      const event = await db.reservationEvent.findFirstOrThrow({
        where: { reservationId: winner.id, type: 'RESCHEDULED' },
      });
      assert.equal(event.actorUserId, winnerIndex === 0 ? clientOne.id : clientTwo.id);
      assert.equal(event.previousStartAt.toISOString(), candidates[winnerIndex].startAt);
      assert.equal(event.newStartAt.toISOString(), winner.startAt);
      assert.equal(event.newEndAt.toISOString(), winner.endAt);
      await db.service.update({ where: { id: service.id }, data: { durationMinutes: 45 } });
    });

    await test('criação disputa com reagendamento e repetições simultâneas não duplicam alteração', async () => {
      const access = loginOne.body.accessToken;
      const original = await create(
        access,
        randomUUID(),
        body(professionals[1], futureSlot(8, 11)),
      );
      assert.equal(original.status, 201);
      const target = futureSlot(12, 11);
      const results = await Promise.all([
        change(access, original.body.id, 'reschedule', { startAt: target }),
        create(loginTwo.body.accessToken, randomUUID(), body(professionals[1], target)),
      ]);
      assert.equal(results.filter(({ status }) => status === 409).length, 1);
      assert.equal(results.filter(({ status }) => [200, 201].includes(status)).length, 1);
      assert.equal(
        await db.reservation.count({
          where: {
            professionalId: professionals[1],
            status: 'CONFIRMED',
            startAt: new Date(target),
          },
        }),
        1,
      );
      const afterRace = await db.reservation.findUniqueOrThrow({ where: { id: original.body.id } });
      assert.equal(
        afterRace.startAt.toISOString(),
        results[0].status === 200 ? target : original.body.startAt,
      );

      const countBefore = await db.reservationEvent.count({
        where: { reservationId: original.body.id },
      });
      const key = randomUUID();
      const input = { startAt: futureSlot(14, 11), reason: 'Novo compromisso' };
      const repeated = await Promise.all(
        [1, 2].map(() => change(access, original.body.id, 'reschedule', input, key)),
      );
      assert.deepEqual(
        repeated.map(({ status }) => status),
        [200, 200],
      );
      assert.deepEqual(repeated[0].body, repeated[1].body);
      const unchanged = await change(access, original.body.id, 'reschedule', input);
      assert.equal(unchanged.status, 200);
      assert.equal(
        await db.reservationEvent.count({ where: { reservationId: original.body.id } }),
        countBefore + 1,
      );
    });

    await test('limite inclusivo de duas horas para cancelar e reagendar', async () => {
      try {
        for (const [index, action] of ['cancel', 'reschedule'].entries()) {
          for (const [boundaryIndex, delta] of [-1, 0, 1].entries()) {
            availabilityClock.now = actualNow;
            const startAt = futureSlot(14, 3 + index * 3 + boundaryIndex);
            const reservation = await create(
              loginOne.body.accessToken,
              randomUUID(),
              body(professionals[0], startAt),
            );
            assert.equal(reservation.status, 201);
            availabilityClock.now = () => new Date(Date.parse(startAt) - 120 * 60_000 + delta);
            const key = randomUUID();
            const input =
              action === 'reschedule'
                ? { startAt: new Date(Date.parse(startAt) + 3_600_000).toISOString() }
                : {};
            const result = await change(
              loginOne.body.accessToken,
              reservation.body.id,
              action,
              input,
              key,
            );
            assert.equal(result.status, delta <= 0 ? 200 : 409);
            if (delta > 0) {
              assert.equal(result.body.code, 'CHANGE_DEADLINE_EXPIRED');
              assert.match(result.body.message, /contato/);
              assert.equal(
                await db.reservationEvent.count({ where: { reservationId: reservation.body.id } }),
                1,
              );
            } else {
              availabilityClock.now = () => new Date(Date.parse(startAt) + 86_400_000);
              const repeated = await change(
                loginOne.body.accessToken,
                reservation.body.id,
                action,
                input,
                key,
              );
              assert.equal(repeated.status, 200);
              assert.deepEqual(repeated.body, result.body);
              assert.equal(
                await db.reservationEvent.count({ where: { reservationId: reservation.body.id } }),
                2,
              );
            }
          }
        }
      } finally {
        availabilityClock.now = actualNow;
      }
    });

    await test('gestor exige motivo, Origin e início futuro, e registra histórico', async () => {
      const origin = process.env.WEB_ORIGIN ?? 'http://localhost:3000';
      const managerLogin = await request('/auth/web/login', {
        method: 'POST',
        origin,
        body: { email: manager.email, password },
      });
      assert.equal(managerLogin.status, 201);
      const cookie = managerLogin.cookies.map((item) => item.split(';')[0]).join('; ');
      const startAt = futureSlot(14, 10);
      const reservation = await create(
        loginOne.body.accessToken,
        randomUUID(),
        body(professionals[0], startAt),
      );
      assert.equal(reservation.status, 201);
      const path = `/management/appointments/${reservation.body.id}`;
      const input = { reason: 'Ajuste solicitado pelo cliente', startAt: futureSlot(16, 10) };
      assert.equal(
        (
          await request(`${path}/reschedule`, {
            cookie,
            method: 'POST',
            key: randomUUID(),
            body: input,
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await request(`${path}/reschedule`, {
            cookie,
            origin,
            method: 'POST',
            key: randomUUID(),
            body: { startAt: input.startAt },
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await request(`${path}/cancel`, {
            access: loginOne.body.accessToken,
            method: 'POST',
            key: randomUUID(),
            body: { reason: 'Teste' },
          })
        ).status,
        403,
      );

      try {
        availabilityClock.now = () => new Date(Date.parse(startAt) - 1);
        const moved = await request(`${path}/reschedule`, {
          cookie,
          origin,
          method: 'POST',
          key: randomUUID(),
          body: input,
        });
        assert.equal(moved.status, 200);
        const event = moved.body.events.find(({ type }) => type === 'RESCHEDULED');
        assert.equal(event.actorUserId, manager.id);
        assert.equal(event.reason, input.reason);
        assert.equal(event.previousStartAt, startAt);
        assert.equal(event.newStartAt, input.startAt);

        availabilityClock.now = () => new Date(input.startAt);
        assert.equal(
          (
            await request(`${path}/cancel`, {
              cookie,
              origin,
              method: 'POST',
              key: randomUUID(),
              body: { reason: 'Teste' },
            })
          ).status,
          409,
        );
        availabilityClock.now = () => new Date(Date.parse(input.startAt) - 1);
        const cancelled = await request(`${path}/cancel`, {
          cookie,
          origin,
          method: 'POST',
          key: randomUUID(),
          body: { reason: 'Solicitação presencial' },
        });
        assert.equal(cancelled.status, 200);
        const cancelEvent = cancelled.body.events.find(({ type }) => type === 'CANCELLED');
        assert.equal(cancelEvent.actorUserId, manager.id);
        assert.equal(cancelEvent.reason, 'Solicitação presencial');
        assert.equal(cancelEvent.previousStartAt, input.startAt);
        assert.equal(cancelEvent.newStartAt, null);
      } finally {
        availabilityClock.now = actualNow;
      }
    });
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
      await db.managerUnit.deleteMany({ where: { user: { id: { in: users } } } });
      await db.user.deleteMany({ where: { id: { in: users } } });
    }
    await app.close();
  }
});
