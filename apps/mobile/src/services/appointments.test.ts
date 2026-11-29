import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type Appointment,
  type AppointmentRequest,
  changeAppointment,
  createAppointment,
  hasPendingAppointment,
  hasPendingAppointmentChange,
  recoverAppointment,
  recoverAppointmentChange,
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
    discountCents: 0,
    listPriceCents: request.expectedPriceCents,
    durationMinutes: request.expectedDurationMinutes,
  },
  professional: { id: request.professionalId, name: 'André Lima' },
  unit: { id: 1, name: 'Barbearia Central', address: 'Rua Exemplo, 100' },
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

test('alteração incerta mantém chave e corpo; bloqueia nova alteração e recupera após reiniciar', async () => {
  const fixture = storageFixture();
  const change = {
    id: appointment.id,
    action: 'reschedule' as const,
    body: { startAt: '2026-10-28T12:00:00.000Z' },
  };
  let key = '';
  const failing = {
    request: async <_T>(
      _path: string,
      _body?: unknown,
      _method?: string,
      headers?: Record<string, string>,
    ) => {
      key = headers?.['Idempotency-Key'] ?? '';
      throw new ApiError(0, 'Sem conexão');
    },
  };

  await assert.rejects(changeAppointment(failing, change, fixture.storage), /Sem conexão/);
  assert.equal(await hasPendingAppointmentChange(fixture.storage), true);
  await assert.rejects(
    changeAppointment(failing, { ...change, action: 'cancel', body: {} }, fixture.storage),
    /alteração incerta/,
  );
  let calls = 0;
  const recovered = await recoverAppointmentChange(
    {
      request: async <T>(
        path: string,
        body?: unknown,
        method?: string,
        headers?: Record<string, string>,
      ) => {
        calls++;
        assert.equal(path, `/appointments/${appointment.id}/reschedule`);
        assert.equal(method, 'POST');
        assert.equal(headers?.['Idempotency-Key'], key);
        assert.deepEqual(body, change.body);

        return appointment as T;
      },
    },
    fixture.storage,
  );

  assert.equal(calls, 1);
  assert.equal(recovered?.id, appointment.id);
  assert.equal(await hasPendingAppointmentChange(fixture.storage), false);
});

test('conflito e prazo vencido limpam tentativa; erro de servidor preserva resultado incerto', async () => {
  for (const status of [409, 500]) {
    const fixture = storageFixture();
    const client = {
      request: async <_T>() => {
        throw new ApiError(status, status === 409 ? 'Prazo vencido' : 'Erro de servidor');
      },
    };

    await assert.rejects(
      changeAppointment(
        client,
        { id: appointment.id, action: 'cancel', body: {} },
        fixture.storage,
      ),
    );
    assert.equal(await hasPendingAppointmentChange(fixture.storage), status === 500);
  }
});

test('resposta tardia de alteração anterior não apaga nova tentativa', async () => {
  const fixture = storageFixture();
  let rejectRequest!: (error: Error) => void;
  let started!: () => void;
  const ready = new Promise<void>((resolve) => {
    started = resolve;
  });
  const request = changeAppointment(
    {
      request: <T>() =>
        new Promise<T>((_resolve, reject) => {
          rejectRequest = reject;
          started();
        }),
    },
    { id: appointment.id, action: 'cancel', body: {} },
    fixture.storage,
  );
  const rejected = assert.rejects(request, /sessão anterior/);
  await ready;
  const replacement = JSON.stringify({
    id: 'new-reservation',
    key: 'new-key',
    action: 'cancel',
    body: {},
  });
  fixture.values.set('barbearia.pendingAppointmentChange', replacement);
  rejectRequest(new ApiError(401, 'Resposta de sessão anterior'));
  await rejected;
  assert.equal(fixture.values.get('barbearia.pendingAppointmentChange'), replacement);
});

test('criação preserva chave após 5xx e recuperação repete exatamente a tentativa', async () => {
  const fixture = storageFixture();
  let key = '';
  const client = {
    request: async <_T>(
      _path: string,
      _body?: unknown,
      _method?: string,
      headers?: Record<string, string>,
    ) => {
      key = headers?.['Idempotency-Key'] ?? '';
      throw new ApiError(503, 'Indisponível');
    },
  };
  await assert.rejects(createAppointment(client, request, fixture.storage));
  assert.equal(await hasPendingAppointment(fixture.storage), true);
  const recovered = await recoverAppointment(
    {
      request: async <T>(
        path: string,
        body?: unknown,
        _method?: string,
        headers?: Record<string, string>,
      ) => {
        if (path.includes('/attempts/')) throw new ApiError(404, 'Não encontrado');
        assert.equal(headers?.['Idempotency-Key'], key);
        assert.deepEqual(body, request);

        return appointment as T;
      },
    },
    fixture.storage,
  );
  assert.equal(recovered?.id, appointment.id);
  assert.equal(await hasPendingAppointment(fixture.storage), false);
});

test('dois envios simultâneos não criam duas chaves nem concorrem no armazenamento', async () => {
  const fixture = storageFixture();
  let release!: () => void;
  let started!: () => void;
  const ready = new Promise<void>((resolve) => {
    started = resolve;
  });
  const client = {
    request: async <T>() => {
      started();
      await new Promise<void>((resolve) => {
        release = resolve;
      });

      return appointment as T;
    },
  };
  const first = createAppointment(client, request, fixture.storage);
  await ready;
  await assert.rejects(createAppointment(client, request, fixture.storage), /em andamento/);
  release();
  await first;
  assert.equal(await hasPendingAppointment(fixture.storage), false);
});

test('criação e alteração incertas não podem iniciar outra operação', async () => {
  const fixture = storageFixture();
  const client = {
    request: async <_T>() => {
      throw new ApiError(0, 'offline');
    },
  };
  await assert.rejects(createAppointment(client, request, fixture.storage));
  await assert.rejects(
    changeAppointment(client, { id: appointment.id, action: 'cancel', body: {} }, fixture.storage),
    /confirmação incerta/,
  );
  fixture.values.clear();
  await assert.rejects(
    changeAppointment(client, { id: appointment.id, action: 'cancel', body: {} }, fixture.storage),
  );
  await assert.rejects(createAppointment(client, request, fixture.storage), /alteração incerta/);
});

test('troca de conta durante leitura do SecureStore não envia a intenção antiga pela nova conta', async () => {
  const fixture = storageFixture();
  let owner = 'ana';
  let release!: () => void;
  let started!: () => void;
  const ready = new Promise<void>((resolve) => {
    started = resolve;
  });
  let block = true;
  const store = {
    ...fixture.storage,
    getItemAsync: async (key: string) => {
      if (block) {
        block = false;
        started();
        await new Promise<void>((resolve) => {
          release = resolve;
        });
      }

      return fixture.storage.getItemAsync(key);
    },
  };
  let calls = 0;
  const client = {
    getSnapshot: () => ({
      status: 'authenticated' as const,
      message: '',
      user: {
        id: owner,
        name: 'Fictício',
        phone: '11999990000',
        email: 'ficticio@barbearia.test',
        role: 'CLIENT' as const,
      },
    }),
    request: async <T>() => {
      calls++;
      return appointment as T;
    },
  };
  const creating = createAppointment(client, request, store);
  const rejected = assert.rejects(creating, /conta mudou/);
  await ready;
  owner = 'bia';
  release();
  await rejected;
  assert.equal(calls, 0);
  assert.equal(await hasPendingAppointment(store), false);
});
