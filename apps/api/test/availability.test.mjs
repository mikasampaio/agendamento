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

test('disponibilidade HTTP respeita configuração, reservas e conflitos futuros', async () => {
  const app = await NestFactory.create(AppModule, {
    logger: false,
    bodyParser: false,
    abortOnError: false,
  });
  const namespace = randomUUID();

  app.use((req, _res, next) => {
    Object.defineProperty(req, 'ip', { value: `availability-test-${namespace}` });
    next();
  });

  configureApp(app);
  await app.listen(0, '127.0.0.1');

  const base = await app.getUrl();
  const db = app.get(Database);
  const password = 'Teste-disponibilidade-2026!';
  const managerEmail = `availability-manager-${namespace}@barbearia.test`;
  let managerId;
  let serviceId;
  let professionalId;
  let reservationId;

  async function request(path, { body, method = 'GET', cookie, origin } = {}) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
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
    const manager = await db.user.create({
      data: {
        email: managerEmail,
        passwordHash: await hashPassword(password),
        role: 'MANAGER',
        managedUnits: { create: { unitId: 1 } },
        name: 'Gestor disponibilidade',
        phone: '11999990000',
      },
    });
    managerId = manager.id;
    const service = await db.service.create({
      data: {
        unitId: 1,
        name: 'Serviço 45 minutos',
        description: 'Teste',
        priceCents: 4500,
        durationMinutes: 45,
      },
    });
    serviceId = service.id;
    const professional = await db.professional.create({
      data: { unitId: 1, name: 'Profissional disponibilidade', bio: 'Teste' },
    });
    professionalId = professional.id;
    await db.professionalService.create({ data: { professionalId, serviceId } });

    const login = await request('/auth/web/login', {
      method: 'POST',
      body: { email: managerEmail, password },
      origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000',
    });
    assert.equal(login.status, 201);
    const cookie = login.cookies.map((item) => item.split(';')[0]).join('; ');
    const origin = process.env.WEB_ORIGIN ?? 'http://localhost:3000';
    const policy = await request('/availability/policy?unitId=1');
    assert.equal(policy.status, 200);
    assert.equal(policy.body.timezone, 'America/Sao_Paulo');
    const date = nextDate(policy.body.today);
    const weekly = Array.from({ length: 7 }, (_, weekday) => ({
      weekday,
      intervals: [
        { start: '09:00', end: '12:00' },
        { start: '13:00', end: '18:00' },
      ],
    }));
    const managementPath = `/management/availability/professionals/${professionalId}`;

    const invalid = await request(managementPath, {
      method: 'PUT',
      cookie,
      origin,
      body: {
        weekly: weekly.map((day) =>
          day.weekday === 1
            ? {
                ...day,
                intervals: [
                  { start: '09:00', end: '12:00' },
                  { start: '11:00', end: '13:00' },
                ],
              }
            : day,
        ),
        blocks: [],
      },
    });
    assert.equal(invalid.status, 400);

    const saved = await request(managementPath, {
      method: 'PUT',
      cookie,
      origin,
      body: { weekly, blocks: [{ date, start: '10:30', end: '11:00', reason: 'Compromisso' }] },
    });
    assert.equal(saved.status, 200);

    const schedule = await request(`/availability/professionals/${professionalId}/schedule`);
    assert.equal(schedule.status, 200);
    assert.equal(typeof schedule.body.openNow, 'boolean');
    assert.equal(schedule.body.weekly.length, 7);
    assert.deepEqual(schedule.body.weekly[1].intervals, [
      { start: '09:00', end: '12:00' },
      { start: '13:00', end: '18:00' },
    ]);
    // Expediente público não expõe bloqueios (com reason) da gestão.
    assert.equal('blocks' in schedule.body, false);

    const missingSchedule = await request(
      `/availability/professionals/${randomUUID()}/schedule`,
    );
    assert.equal(missingSchedule.status, 404);

    const params = new URLSearchParams({ serviceId, professionalId, date });
    const initial = await request(`/availability/slots?${params}`);
    assert.equal(initial.status, 200);
    assert.equal(
      initial.body.slots.some((slot) => slot.localTime === '10:00'),
      false,
    );
    assert.equal(
      initial.body.slots.some((slot) => slot.localTime === '11:30'),
      false,
    );
    assert.equal(
      initial.body.slots.some((slot) => slot.localTime === '13:00'),
      true,
    );

    const first = initial.body.slots.find((slot) => slot.localTime === '09:00');
    assert.ok(first);
    const reservation = await db.reservation.create({
      data: {
        professionalId,
        serviceId,
        unitId: 1,
        unitName: 'Unidade teste',
        unitAddress: 'Endereço teste',
        startAt: first.startAt,
        endAt: first.endAt,
        serviceName: service.name,
        priceCents: service.priceCents,
        durationMinutes: service.durationMinutes,
      },
    });
    reservationId = reservation.id;

    const occupied = await request(`/availability/slots?${params}`);
    assert.equal(
      occupied.body.slots.some((slot) => slot.localTime === '09:00'),
      false,
    );
    assert.equal(
      occupied.body.slots.some((slot) => slot.localTime === '09:45'),
      true,
    );

    const conflict = await request(managementPath, {
      method: 'PUT',
      cookie,
      origin,
      body: { weekly, blocks: [{ date, start: '09:15', end: '09:30', reason: 'Conflito' }] },
    });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.conflicts[0].id, reservationId);
  } finally {
    if (reservationId) await db.reservation.deleteMany({ where: { id: reservationId } });
    if (professionalId) {
      await db.exceptionalBlock.deleteMany({ where: { professionalId } });
      await db.weeklyScheduleInterval.deleteMany({ where: { professionalId } });
      await db.professionalService.deleteMany({ where: { professionalId } });
      await db.professional.deleteMany({ where: { id: professionalId } });
    }
    if (serviceId) await db.service.deleteMany({ where: { id: serviceId } });
    if (managerId) {
      await db.session.deleteMany({ where: { userId: managerId } });
      await db.managerUnit.deleteMany({ where: { user: { id: managerId } } });
      await db.user.deleteMany({ where: { id: managerId } });
    }
    await app.close();
  }
});
