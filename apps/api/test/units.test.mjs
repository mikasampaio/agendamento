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

const UNIT_A = 1;

function nextDate(date) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + 1);

  return value.toISOString().slice(0, 10);
}

test('múltiplas unidades: escopo público, acesso do gestor, snapshot e conflito do cliente', async () => {
  const app = await NestFactory.create(AppModule, {
    logger: false,
    bodyParser: false,
    abortOnError: false,
  });
  const namespace = randomUUID();

  app.use((req, _res, next) => {
    Object.defineProperty(req, 'ip', { value: `units-test-${namespace}` });
    next();
  });

  configureApp(app);
  await app.listen(0, '127.0.0.1');

  const base = await app.getUrl();
  const db = app.get(Database);
  const password = 'Teste-unidades-2026!';
  const users = [];
  const services = [];
  const professionals = [];
  const createdUnits = [];
  let unitB;

  const origin = process.env.WEB_ORIGIN ?? 'http://localhost:3000';

  /** `access` é o Bearer do app (cliente) ou o cookie do painel (gestor/dono). */
  async function request(path, { body, method = 'GET', access, key } = {}) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(access?.cookie
          ? { Cookie: access.cookie, Origin: origin }
          : access
            ? { Authorization: `Bearer ${access}` }
            : {}),
        ...(key ? { 'Idempotency-Key': key } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    return {
      status: response.status,
      body: await response.json().catch(() => null),
      cookies: response.headers.getSetCookie(),
    };
  }

  /** Serviço e profissional reserváveis na unidade, com expediente o dia inteiro. */
  async function catalog(unitId, label) {
    const service = await db.service.create({
      data: {
        unitId,
        name: `Serviço ${label}`,
        description: 'Teste',
        priceCents: 5000,
        durationMinutes: 30,
      },
    });
    const professional = await db.professional.create({
      data: { unitId, name: `Profissional ${label}`, bio: 'Teste' },
    });

    services.push(service.id);
    professionals.push(professional.id);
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

    return { service, professional };
  }

  async function account(role, label, unitIds = []) {
    const user = await db.user.create({
      data: {
        email: `units-${label}-${namespace}@barbearia.test`,
        passwordHash: await hashPassword(password),
        role,
        name: `Conta ${label}`,
        phone: '11999990000',
        managedUnits: { create: unitIds.map((unitId) => ({ unitId })) },
      },
    });

    users.push(user.id);

    if (role === 'CLIENT') {
      const login = await request('/auth/login', {
        method: 'POST',
        body: { email: user.email, password },
      });

      assert.equal(login.status, 201);

      return { user, access: login.body.accessToken };
    }

    const response = await fetch(`${base}/auth/web/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify({ email: user.email, password }),
    });

    assert.equal(response.status, 201, `login web de ${role}`);

    const cookie = response.headers
      .getSetCookie()
      .map((item) => item.split(';')[0])
      .join('; ');

    return { user, access: { cookie } };
  }

  try {
    unitB = await db.establishment.create({
      data: {
        name: 'Unidade B teste',
        address: 'Rua B, 1',
        phone: '11999990009',
        timezone: 'UTC',
      },
    });

    const a = await catalog(UNIT_A, `A ${namespace}`);
    const b = await catalog(unitB.id, `B ${namespace}`);
    const client = await account('CLIENT', 'client');
    const managerA = await account('MANAGER', 'manager-a', [UNIT_A]);
    const managerB = await account('MANAGER', 'manager-b', [unitB.id]);
    const owner = await account('OWNER', 'owner');

    const policyB = await request(`/availability/policy?unitId=${unitB.id}`);
    const date = nextDate(policyB.body.today);
    const bookingBody = ({ service, professional }, startAt) => ({
      serviceId: service.id,
      professionalId: professional.id,
      startAt,
      expectedServiceName: service.name,
      expectedPriceCents: service.priceCents,
      expectedDurationMinutes: service.durationMinutes,
    });

    await test('consultas públicas exigem a unidade', async () => {
      assert.equal((await request('/catalog/services')).status, 400);
      assert.equal((await request('/availability/policy')).status, 400);
      assert.equal(policyB.body.timezone, 'UTC');

      const units = await request('/catalog/units');
      assert.ok(units.body.some((unit) => unit.id === unitB.id));
      assert.ok(units.body.some((unit) => unit.id === UNIT_A));

      const listB = await request(`/catalog/services?unitId=${unitB.id}`);
      assert.equal(listB.status, 200);
      assert.ok(listB.body.some((service) => service.id === b.service.id));
      assert.equal(
        listB.body.some((service) => service.id === a.service.id),
        false,
      );
      assert.equal((await request('/catalog/services?unitId=999999')).status, 404);
    });

    await test('serviço e profissional de unidades diferentes não formam seleção', async () => {
      // Vínculo cruzado inserido direto no banco: a API precisa recusá-lo mesmo assim.
      await db.professionalService.create({
        data: { professionalId: b.professional.id, serviceId: a.service.id },
      });

      const params = new URLSearchParams({
        serviceId: a.service.id,
        professionalId: b.professional.id,
        date,
      });

      assert.equal((await request(`/availability/slots?${params}`)).status, 404);
      assert.equal(
        (await request(`/catalog/services/${a.service.id}/professionals/${b.professional.id}`))
          .status,
        404,
      );

      const cross = await request(`/management/catalog/professionals/${a.professional.id}`, {
        method: 'PATCH',
        access: managerA.access,
        body: { name: a.professional.name, bio: 'Teste', active: true, serviceIds: [b.service.id] },
      });

      assert.equal(cross.status, 400);
    });

    await test('gestor só acessa as unidades atribuídas; dono acessa todas', async () => {
      const ownList = await request('/management/catalog/services?unitId=1', {
        access: managerA.access,
      });

      assert.equal(ownList.status, 200);
      assert.equal(
        ownList.body.some((service) => service.id === b.service.id),
        false,
      );
      assert.ok(ownList.body.every((service) => service.unitId === UNIT_A));

      for (const [path, method, body] of [
        [`/management/catalog/services?unitId=${unitB.id}`, 'GET'],
        [`/management/catalog/establishment?unitId=${unitB.id}`, 'GET'],
        [
          `/management/catalog/services/${b.service.id}`,
          'PATCH',
          {
            name: b.service.name,
            description: 'Teste',
            priceCents: 1,
            durationMinutes: 30,
            active: true,
            // Categoria "Corte" do seed; obrigatória para o corpo passar na validação e atingir o 403 de acesso.
            categoryId: '30000000-0000-4000-8000-000000000001',
          },
        ],
        [`/management/availability/professionals/${b.professional.id}`, 'GET'],
        [`/management/appointments?date=${date}&unitId=${unitB.id}`, 'GET'],
        [`/management/appointments/attention?unitId=${unitB.id}`, 'GET'],
      ])
        assert.equal(
          (await request(path, { method, body, access: managerA.access })).status,
          403,
          `${method} ${path}`,
        );

      assert.equal(
        (await db.service.findUniqueOrThrow({ where: { id: b.service.id } })).priceCents,
        5000,
      );
      assert.equal(
        (await request(`/management/catalog/services?unitId=${unitB.id}`, { access: owner.access }))
          .status,
        200,
      );
      assert.equal(
        (await request(`/management/catalog/services?unitId=${UNIT_A}`, { access: owner.access }))
          .status,
        200,
      );
      // A unidade é obrigatória mesmo para quem só acessa uma.
      for (const account of [owner, managerA])
        assert.equal(
          (await request('/management/catalog/services', { access: account.access })).status,
          400,
        );
    });

    let reservation;

    await test('reserva guarda a unidade, usa o fuso dela e conflita entre unidades', async () => {
      const slots = await request(
        `/availability/slots?${new URLSearchParams({
          serviceId: b.service.id,
          professionalId: b.professional.id,
          date,
        })}`,
      );
      const slot = slots.body.slots.find((item) => item.localTime === '12:00');

      assert.ok(slot);

      const created = await request('/appointments', {
        method: 'POST',
        access: client.access,
        key: randomUUID(),
        body: bookingBody(b, slot.startAt),
      });

      assert.equal(created.status, 201);
      assert.deepEqual(created.body.unit, {
        id: unitB.id,
        name: 'Unidade B teste',
        address: 'Rua B, 1',
      });
      assert.equal(created.body.timezone, 'UTC');
      assert.equal(created.body.localTime, '12:00');
      reservation = created.body;

      // Mesmo instante em outra unidade: o cliente não pode estar em dois lugares.
      const elsewhere = await request('/appointments', {
        method: 'POST',
        access: client.access,
        key: randomUUID(),
        body: bookingBody(a, slot.startAt),
      });

      assert.equal(elsewhere.status, 409);
      assert.equal(elsewhere.body.code, 'CLIENT_TIME_CONFLICT');

      await db.establishment.update({ where: { id: unitB.id }, data: { name: 'Unidade B nova' } });

      const detail = await request(`/appointments/${reservation.id}`, { access: client.access });

      assert.equal(detail.body.unit.name, 'Unidade B teste');
    });

    await test('ações do gestor sobre reservas validam a unidade', async () => {
      assert.equal(
        (await request(`/management/appointments/${reservation.id}`, { access: managerA.access }))
          .status,
        403,
      );

      const cancel = await request(`/management/appointments/${reservation.id}/cancel`, {
        method: 'POST',
        access: managerA.access,
        key: randomUUID(),
        body: { reason: 'Teste' },
      });

      assert.equal(cancel.status, 403);
      assert.equal(
        (await db.reservation.findUniqueOrThrow({ where: { id: reservation.id } })).status,
        'CONFIRMED',
      );

      const agenda = await request(`/management/appointments?date=${date}&unitId=${unitB.id}`, {
        access: managerB.access,
      });

      assert.equal(agenda.status, 200);
      assert.ok(agenda.body.appointments.some((item) => item.id === reservation.id));

      const agendaA = await request(`/management/appointments?unitId=1&date=${date}`, {
        access: managerA.access,
      });

      assert.equal(agendaA.status, 200);
      assert.equal(
        agendaA.body.appointments.some((item) => item.id === reservation.id),
        false,
      );
    });

    await test('troca de fuso recusa reservas futuras que sairiam do expediente', async () => {
      await db.weeklyScheduleInterval.updateMany({
        where: { professionalId: b.professional.id },
        data: { startMinute: 9 * 60, endMinute: 18 * 60 },
      });

      const path = `/management/catalog/establishment/timezone?unitId=${unitB.id}`;
      // 12:00 UTC vira 21:00 em Tóquio, fora do expediente das 9h às 18h.
      const tokyo = await request(path, {
        method: 'PATCH',
        access: managerB.access,
        body: { timezone: 'Asia/Tokyo' },
      });

      assert.equal(tokyo.status, 409);
      assert.equal(tokyo.body.code, 'TIMEZONE_CONFLICT');
      assert.ok(tokyo.body.conflicts.some((conflict) => conflict.id === reservation.id));
      assert.equal(
        (await db.establishment.findUniqueOrThrow({ where: { id: unitB.id } })).timezone,
        'UTC',
      );

      const london = await request(path, {
        method: 'PATCH',
        access: managerB.access,
        body: { timezone: 'Europe/London' },
      });

      assert.equal(london.status, 200);
      assert.equal(london.body.timezone, 'Europe/London');
    });

    await test('dono cria unidade, atribui gestores e desativa; gestor não', async () => {
      const unitInput = {
        name: 'Unidade C teste',
        phone: '11999990010',
        postalCode: '01001000',
        street: 'Rua C',
        number: '3',
        complement: '',
        neighborhood: 'Centro',
        city: 'São Paulo',
        state: 'SP',
        timezone: 'America/Sao_Paulo',
      };

      assert.equal(
        (
          await request('/management/units', {
            method: 'POST',
            access: managerA.access,
            body: unitInput,
          })
        ).status,
        403,
      );

      const created = await request('/management/units', {
        method: 'POST',
        access: owner.access,
        body: unitInput,
      });

      assert.equal(created.status, 201);
      createdUnits.push(created.body.id);
      assert.equal(created.body.active, true);
      assert.ok(created.body.address.startsWith('Rua C, 3'));

      const managersPath = `/management/units/${created.body.id}/managers`;

      assert.equal(
        (
          await request(`${managersPath}/${client.user.id}`, {
            method: 'PUT',
            access: owner.access,
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await request(`${managersPath}/${managerA.user.id}`, {
            method: 'PUT',
            access: managerA.access,
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await request(`${managersPath}/${managerA.user.id}`, {
            method: 'PUT',
            access: owner.access,
          })
        ).status,
        204,
      );

      assert.equal(
        (await request('/management/managers', { access: managerA.access })).status,
        403,
      );
      assert.ok(
        (await request('/management/managers', { access: owner.access })).body.some(
          (manager) => manager.id === managerA.user.id,
        ),
      );

      const visible = await request('/management/units', { access: managerA.access });

      assert.ok(visible.body.some((unit) => unit.id === created.body.id));
      assert.ok(
        (await request(managersPath, { access: owner.access })).body.some(
          (manager) => manager.id === managerA.user.id,
        ),
      );
      assert.equal(
        (
          await request(`${managersPath}/${managerA.user.id}`, {
            method: 'DELETE',
            access: owner.access,
          })
        ).status,
        204,
      );
      assert.equal(
        (await request('/management/units', { access: managerA.access })).body.some(
          (unit) => unit.id === created.body.id,
        ),
        false,
      );

      const statusPath = `/management/units/${created.body.id}/active`;

      assert.equal(
        (
          await request(statusPath, {
            method: 'PATCH',
            access: managerA.access,
            body: { active: false },
          })
        ).status,
        403,
      );

      const disabled = await request(statusPath, {
        method: 'PATCH',
        access: owner.access,
        body: { active: false },
      });

      assert.equal(disabled.status, 200);
      assert.equal(disabled.body.active, false);
    });

    await test('transferir profissional exige as duas unidades e nenhuma reserva futura', async () => {
      const blocked = await request(`/management/catalog/professionals/${b.professional.id}/unit`, {
        method: 'PATCH',
        access: owner.access,
        body: { unitId: UNIT_A },
      });

      assert.equal(blocked.status, 409);
      assert.equal(blocked.body.code, 'PROFESSIONAL_HAS_FUTURE_RESERVATIONS');

      const path = `/management/catalog/professionals/${a.professional.id}/unit`;

      assert.equal(
        (
          await request(path, {
            method: 'PATCH',
            access: managerA.access,
            body: { unitId: unitB.id },
          })
        ).status,
        403,
      );

      const moved = await request(path, {
        method: 'PATCH',
        access: owner.access,
        body: { unitId: unitB.id },
      });

      assert.equal(moved.status, 200);
      assert.equal(moved.body.unitId, unitB.id);
      assert.deepEqual(moved.body.serviceIds, []);
      assert.equal(
        await db.professionalService.count({
          where: { professionalId: a.professional.id, enabled: true },
        }),
        0,
      );
    });

    await test('unidade inativa some do app e preserva as reservas', async () => {
      await db.establishment.update({ where: { id: unitB.id }, data: { active: false } });

      // O painel ainda opera a unidade desativada: a política informa o fuso dela.
      assert.equal((await request(`/availability/policy?unitId=${unitB.id}`)).status, 200);

      const units = await request('/catalog/units');

      assert.equal(
        units.body.some((unit) => unit.id === unitB.id),
        false,
      );
      assert.equal((await request(`/catalog/services?unitId=${unitB.id}`)).status, 404);
      assert.equal((await request(`/catalog/services/${b.service.id}`)).status, 404);
      assert.equal((await request(`/catalog/professionals/${b.professional.id}`)).status, 404);

      const params = new URLSearchParams({
        serviceId: b.service.id,
        professionalId: b.professional.id,
        date,
      });

      assert.equal((await request(`/availability/slots?${params}`)).status, 404);

      const upcoming = await request('/appointments?scope=upcoming', { access: client.access });

      assert.ok(upcoming.body.some((item) => item.id === reservation.id));

      // Mesmo com uma só unidade ativa, a unidade continua obrigatória.
      assert.equal((await request('/catalog/services')).status, 400);
      assert.equal((await request('/catalog/services?unitId=1')).status, 200);
    });
  } finally {
    // Só os fixtures deste teste são removidos; endpoints do produto não excluem registros.
    const reservations = {
      OR: [{ clientId: { in: users } }, { professionalId: { in: professionals } }],
    };

    await db.idempotencyRecord.deleteMany({ where: { reservation: reservations } });
    await db.reservationEvent.deleteMany({ where: { reservation: reservations } });
    await db.reservation.deleteMany({ where: reservations });
    await db.professionalService.deleteMany({ where: { professionalId: { in: professionals } } });
    await db.weeklyScheduleInterval.deleteMany({
      where: { professionalId: { in: professionals } },
    });
    await db.professional.deleteMany({ where: { id: { in: professionals } } });
    await db.service.deleteMany({ where: { id: { in: services } } });
    await db.managerUnit.deleteMany({
      where: { OR: [{ userId: { in: users } }, { unitId: { in: createdUnits } }] },
    });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.establishment.deleteMany({ where: { id: { in: createdUnits } } });

    if (unitB) await db.establishment.delete({ where: { id: unitB.id } });

    await app.close();
  }
});
