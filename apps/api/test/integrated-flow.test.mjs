import 'dotenv/config';
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { NestFactory } from '@nestjs/core';
import { QueryClient } from '@tanstack/react-query';
import {
  changeAppointment,
  createAppointment,
  hasPendingAppointment,
  listAppointments,
  recoverAppointment,
} from '../../mobile/src/services/appointments.ts';
import { ApiError, SessionClient } from '../../mobile/src/services/session-client.ts';
import { AppModule } from '../dist-test/app.module.js';
import { hashPassword } from '../dist-test/auth/security/password.js';
import { AvailabilityClock } from '../dist-test/availability/availability-clock.js';
import { configureApp } from '../dist-test/bootstrap.js';
import { Database } from '../dist-test/database.js';

// Executes the actual mobile and panel TypeScript clients against compiled Nest + PostgreSQL.
// It does not claim to exercise native screens, a browser, or assistive technology.
test('fluxo integrado: configuração → app → painel → reagendamento → cancelamento → ocupação → balcão concluído', async () => {
  const app = await NestFactory.create(AppModule, {
    logger: false,
    bodyParser: false,
    abortOnError: false,
  });
  const namespace = randomUUID();
  app.use((req, _res, next) => {
    Object.defineProperty(req, 'ip', { value: `integrated-${namespace}` });
    next();
  });
  configureApp(app);
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  const db = app.get(Database);
  const clock = app.get(AvailabilityClock);
  const realNow = clock.now.bind(clock);
  const date = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
  clock.now = () => new Date(`${date}T08:00:00.000Z`);
  const originalFetch = globalThis.fetch;
  const originalBase = process.env.NEXT_PUBLIC_API_URL;
  process.env.NEXT_PUBLIC_API_URL = base;
  const users = [];
  const clients = [];
  let service;
  let professional;
  let cookie = '';
  const password = 'Integracao-ficticia-2026!';
  const origin = process.env.WEB_ORIGIN ?? 'http://localhost:3000';

  async function http(path, body, method = 'GET') {
    const response = await originalFetch(`${base}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: body ? JSON.stringify(body) : undefined,
    });
    assert.ok(response.ok, `HTTP ${response.status} em ${path.split('?')[0]}`);

    return { body: await response.json(), response };
  }

  function storage() {
    const values = new Map();

    return {
      values,
      getItemAsync: async (key) => values.get(key) ?? null,
      setItemAsync: async (key, value) => {
        values.set(key, value);
      },
      deleteItemAsync: async (key) => {
        values.delete(key);
      },
    };
  }

  try {
    const manager = await db.user.create({
      data: {
        name: 'Gestor integrado fictício',
        email: `manager-${namespace}@barbearia.test`,
        phone: '11999990000',
        role: 'MANAGER',
        managedUnits: { create: { unitId: 1 } },
        passwordHash: await hashPassword(password),
      },
    });
    users.push(manager.id);
    const loggedIn = await http('/auth/web/login', { email: manager.email, password }, 'POST');
    const jar = new Map(
      loggedIn.response.headers.getSetCookie().map((value) => {
        const pair = value.split(';')[0];
        const at = pair.indexOf('=');
        return [pair.slice(0, at), pair.slice(at + 1)];
      }),
    );
    cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ');
    globalThis.fetch = async (url, options) => {
      if (options?.credentials !== 'include') return originalFetch(url, options);

      const headers = new Headers(options.headers);
      headers.set('Cookie', cookie);
      headers.set('Origin', origin);
      const result = await originalFetch(url, { ...options, headers });
      for (const entry of result.headers.getSetCookie()) {
        const pair = entry.split(';')[0];
        const at = pair.indexOf('=');
        jar.set(pair.slice(0, at), pair.slice(at + 1));
      }
      cookie = [...jar].map(([name, value]) => `${name}=${value}`).join('; ');

      return result;
    };
    const { catalogRequest, availabilityRequest } = await import('../../web/lib/catalog.ts');
    const { appointmentRequest } = await import('../../web/lib/appointments.ts');
    // 1. Configure through the panel's actual HTTP client, not direct domain inserts.
    service = await catalogRequest(
      'services?unitId=1',
      {
        name: `Serviço integrado ${namespace}`,
        description: 'Demonstração fictícia',
        priceCents: 4500,
        durationMinutes: 30,
        active: true,
        // Categoria "Corte" do seed; categoria é obrigatória.
        categoryId: '30000000-0000-4000-8000-000000000001',
      },
      'POST',
    );
    professional = await catalogRequest(
      'professionals?unitId=1',
      { name: 'Profissional integrado', bio: 'Fictício', active: true, serviceIds: [service.id] },
      'POST',
    );
    await availabilityRequest(
      professional.id,
      {
        weekly: Array.from({ length: 7 }, (_, weekday) => ({
          weekday,
          intervals: [{ start: '09:00', end: '18:00' }],
        })),
        blocks: [],
      },
      'PUT',
    );
    const publicSelection = (
      await http(`/catalog/services/${service.id}/professionals/${professional.id}`)
    ).body;
    assert.equal(publicSelection.service.priceCents, 4500);
    const slotsPath = `/availability/slots?${new URLSearchParams({ serviceId: service.id, professionalId: professional.id, date })}`;
    const available = (await http(slotsPath)).body;
    assert.ok(available.slots.length > 3);
    const [firstSlot, secondSlot] = [available.slots[0], available.slots[4]];
    let loseCreationResponse = true;
    for (let index = 0; index < 2; index++) {
      const email = `client-${index}-${namespace}@barbearia.test`;
      const account = (
        await http(
          '/auth/register',
          { email, password, name: `Cliente fictício ${index}`, phone: '11999990001' },
          'POST',
        )
      ).body;
      users.push(account.id);
      const store = storage();
      const cache = new QueryClient();
      const send = async (url, options) => {
        const response = await originalFetch(url, options);
        if (
          index === 0 &&
          loseCreationResponse &&
          options?.method === 'POST' &&
          String(url).endsWith('/appointments')
        ) {
          loseCreationResponse = false;
          assert.equal(response.status, 201);
          // The server committed; the response body is cut off in transit.
          return new Response('{"id":', { status: 201 });
        }

        return response;
      };
      const client = new SessionClient(base, store, cache, send);
      clients.push({ client, store, cache });
      await client.login(email, password);
    }
    const [one, two] = clients;
    const input = (slot) => ({
      serviceId: service.id,
      professionalId: professional.id,
      startAt: slot.startAt,
      expectedServiceName: service.name,
      expectedPriceCents: 4500,
      expectedDurationMinutes: 30,
    });
    // 2. Create with the mobile client; recover a lost response without a new key/booking.
    await assert.rejects(
      createAppointment(one.client, input(firstSlot), one.store),
      (error) => error instanceof ApiError && error.status === 0,
    );
    assert.equal(await hasPendingAppointment(one.store), true);
    const booked = await recoverAppointment(one.client, one.store);
    assert.ok(booked);
    assert.equal(await hasPendingAppointment(one.store), false);
    assert.equal(await db.reservation.count({ where: { professionalId: professional.id } }), 1);
    assert.equal(await db.reservationEvent.count({ where: { reservationId: booked.id } }), 1);
    // 3. See the same reservation in the panel after querying the agenda.
    const agenda = await appointmentRequest(
      `?unitId=1&date=${date}&professionalId=${professional.id}`,
    );
    assert.ok(agenda.appointments.some(({ id }) => id === booked.id));
    const summary = agenda.appointments.find(({ id }) => id === booked.id);
    assert.equal(Object.hasOwn(summary, 'events'), false);
    assert.equal(Object.hasOwn(summary.client, 'phone'), false);
    assert.equal(Object.hasOwn(summary.client, 'email'), false);
    const details = await appointmentRequest(`/${booked.id}`);
    assert.equal(details.client.id, users[1]);
    assert.equal(details.events[0].type, 'CREATED');
    assert.equal(Object.hasOwn(booked, 'client'), false);
    assert.equal(Object.hasOwn(booked, 'events'), false);
    // 4. Reschedule and verify both clients observe fresh availability/state.
    const moved = await changeAppointment(
      one.client,
      { id: booked.id, action: 'reschedule', body: { startAt: secondSlot.startAt } },
      one.store,
    );
    assert.equal(moved.startAt, secondSlot.startAt);
    const afterMove = (await http(slotsPath)).body;
    assert.ok(afterMove.slots.some(({ startAt }) => startAt === firstSlot.startAt));
    assert.ok(!afterMove.slots.some(({ startAt }) => startAt === secondSlot.startAt));
    assert.equal((await appointmentRequest(`/${booked.id}`)).startAt, secondSlot.startAt);
    // 5–6. Cancel, then let another authenticated customer occupy exactly the freed slot.
    await changeAppointment(one.client, { id: booked.id, action: 'cancel', body: {} }, one.store);
    assert.equal((await listAppointments(one.client, 'upcoming')).length, 0);
    assert.equal((await listAppointments(one.client, 'history'))[0].status, 'CANCELLED');
    assert.ok(
      (await http(slotsPath)).body.slots.some(({ startAt }) => startAt === secondSlot.startAt),
    );
    const replacement = await createAppointment(two.client, input(secondSlot), two.store);
    assert.equal(replacement.startAt, secondSlot.startAt);
    await assert.rejects(
      one.client.request(`/appointments/${replacement.id}`),
      (error) => error instanceof ApiError && error.status === 404,
    );
    // Expired access during use renews and retains only a refresh token on the device.
    const oldRefresh = two.store.values.get('barbearia.refresh');
    await db.session.updateMany({
      where: { userId: users[2] },
      data: { accessExpiresAt: new Date(0) },
    });
    assert.ok(
      (await listAppointments(two.client, 'upcoming')).some(({ id }) => id === replacement.id),
    );
    assert.ok(two.store.values.get('barbearia.refresh') !== oldRefresh);
    assert.equal(
      [...two.store.values.keys()].some((key) => key.includes('profile')),
      false,
    );
    // 7. Register an unrelated walk-in contact and close at the server's start boundary.
    const counterSlot = (await http(slotsPath)).body.slots.find(
      ({ startAt }) => startAt > replacement.endAt,
    );
    assert.ok(counterSlot);
    const counter = await appointmentRequest(
      '',
      {
        ...input(counterSlot),
        customer: { kind: 'WALK_IN', name: 'Balcão fictício', phone: '11999990001' },
      },
      'POST',
      randomUUID(),
    );
    assert.equal(counter.client, null);
    await assert.rejects(
      one.client.request(`/appointments/${counter.id}`),
      (error) => error instanceof ApiError && error.status === 404,
    );
    await assert.rejects(
      appointmentRequest(`/${counter.id}/finish`, { status: 'COMPLETED' }, 'POST', randomUUID()),
      (error) => error.status === 409,
    );
    clock.now = () => new Date(counter.startAt);
    const key = randomUUID();
    const closed = await appointmentRequest(
      `/${counter.id}/finish`,
      { status: 'COMPLETED' },
      'POST',
      key,
    );
    assert.equal(closed.status, 'COMPLETED');
    assert.equal(closed.events.at(-1).actorUserId, manager.id);
    assert.equal(closed.events.at(-1).newStatus, 'COMPLETED');
    await appointmentRequest(`/${counter.id}/finish`, { status: 'COMPLETED' }, 'POST', key);
    assert.equal(
      await db.reservationEvent.count({ where: { reservationId: counter.id, type: 'COMPLETED' } }),
      1,
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalBase === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originalBase;
    clock.now = realNow;
    for (const { client, cache } of clients) {
      client.dispose();
      cache.clear();
    }
    await db.idempotencyRecord.deleteMany({ where: { userId: { in: users } } });
    await db.reservationEvent.deleteMany({ where: { actorUserId: { in: users } } });
    if (professional) {
      await db.reservation.deleteMany({ where: { professionalId: professional.id } });
      await db.weeklyScheduleInterval.deleteMany({ where: { professionalId: professional.id } });
      await db.professionalService.deleteMany({ where: { professionalId: professional.id } });
      await db.professional.delete({ where: { id: professional.id } });
    }
    if (service) await db.service.delete({ where: { id: service.id } });
    await db.session.deleteMany({ where: { userId: { in: users } } });
    await db.managerUnit.deleteMany({ where: { user: { id: { in: users } } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await app.close();
  }
});
