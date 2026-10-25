import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type Appointment,
  type AppointmentRequest,
  createAppointment,
  hasPendingAppointment,
  recoverAppointment,
} from './appointments';
import { ApiError } from './session-client';

function storageFixture() {
  const values = new Map<string, string>();

  return {
    values,
    storage: {
      getItemAsync: async (key: string) => values.get(key) ?? null,
      setItemAsync: async (key: string, value: string) => {
        values.set(key, value);
      },
      deleteItemAsync: async (key: string) => {
        values.delete(key);
      },
    },
  };
}

const request: AppointmentRequest = {
  serviceId: '11111111-1111-4111-8111-111111111111',
  professionalId: '22222222-2222-4222-8222-222222222222',
  startAt: '2026-10-27T12:00:00.000Z',
  expectedServiceName: 'Corte clássico',
  expectedPriceCents: 4500,
  expectedDurationMinutes: 30,
};

const appointment: Appointment = {
  id: '33333333-3333-4333-8333-333333333333',
  status: 'CONFIRMED',
  startAt: request.startAt,
  endAt: '2026-10-27T12:30:00.000Z',
  createdAt: '2026-10-25T12:00:00.000Z',
  timezone: 'America/Sao_Paulo',
  localDate: '2026-10-27',
  localTime: '09:00',
  service: {
    id: request.serviceId,
    name: request.expectedServiceName,
    priceCents: request.expectedPriceCents,
    durationMinutes: request.expectedDurationMinutes,
  },
  professional: { id: request.professionalId, name: 'André Lima' },
};

test('falha incerta preserva a chave e recuperação consulta o resultado sem duplicar', async () => {
  const fixture = storageFixture();
  let createdKey = '';
  let postCalls = 0;
  const uncertainClient = {
    request: async <_T>(
      _path: string,
      _body?: unknown,
      _method?: string,
      headers?: Record<string, string>,
    ) => {
      postCalls++;
      createdKey = headers?.['Idempotency-Key'] ?? '';
      throw new ApiError(0, 'Sem conexão.');
    },
  };

  await assert.rejects(createAppointment(uncertainClient, request, fixture.storage), /Sem conexão/);
  assert.equal(await hasPendingAppointment(fixture.storage), true);

  const recoveryClient = {
    request: async <T>(path: string) => {
      assert.equal(path, `/appointments/attempts/${createdKey}`);

      return appointment as T;
    },
  };
  const recovered = await recoverAppointment(recoveryClient, fixture.storage);

  assert.equal(recovered?.id, appointment.id);
  assert.equal(postCalls, 1);
  assert.equal(await hasPendingAppointment(fixture.storage), false);
});

test('tentativa ausente no servidor repete o mesmo corpo e a mesma chave', async () => {
  const fixture = storageFixture();
  let originalKey = '';
  const uncertainClient = {
    request: async <_T>(
      _path: string,
      _body?: unknown,
      _method?: string,
      headers?: Record<string, string>,
    ) => {
      originalKey = headers?.['Idempotency-Key'] ?? '';
      throw new ApiError(0, 'Sem conexão.');
    },
  };

  await assert.rejects(createAppointment(uncertainClient, request, fixture.storage));

  const calls: { path: string; body?: unknown; key?: string }[] = [];
  const retryClient = {
    request: async <T>(
      path: string,
      body?: unknown,
      _method?: string,
      headers?: Record<string, string>,
    ) => {
      calls.push({ path, body, key: headers?.['Idempotency-Key'] });

      if (path.startsWith('/appointments/attempts/'))
        throw new ApiError(404, 'Tentativa não encontrada.');

      return appointment as T;
    },
  };
  const recovered = await recoverAppointment(retryClient, fixture.storage);

  assert.equal(recovered?.id, appointment.id);
  assert.deepEqual(calls[1], {
    path: '/appointments',
    body: request,
    key: originalKey,
  });
  assert.equal(await hasPendingAppointment(fixture.storage), false);
});

test('erro determinístico limpa a tentativa pendente', async () => {
  const fixture = storageFixture();
  const client = {
    request: async <_T>() => {
      throw new ApiError(409, 'Horário ocupado.', { code: 'SLOT_UNAVAILABLE' });
    },
  };

  await assert.rejects(createAppointment(client, request, fixture.storage), /Horário ocupado/);
  assert.equal(await hasPendingAppointment(fixture.storage), false);
});
