import type { Availability } from './catalog';
import { ApiError, type SessionClient } from './session-client';

export type AppointmentRequest = {
  serviceId: string;
  professionalId: string;
  startAt: string;
  expectedServiceName: string;
  expectedPriceCents: number;
  expectedDurationMinutes: number;
};
export type Appointment = {
  id: string;
  status: 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';
  startAt: string;
  endAt: string;
  createdAt: string;
  timezone: string;
  localDate: string;
  localTime: string;
  service: {
    id: string;
    name: string;
    /** Valor confirmado (com desconto, se houver). */
    priceCents: number;
    discountCents: number;
    listPriceCents: number;
    durationMinutes: number;
  };
  professional: { id: string; name: string };
  /** Unidade com nome e endereço como estavam na confirmação. */
  unit: { id: number; name: string; address: string };
};
type PendingAttempt = { key: string; request: AppointmentRequest };
type AppointmentStorage = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};
type AuthenticatedClient = Pick<SessionClient, 'request'> &
  Partial<Pick<SessionClient, 'getSnapshot'>>;

const PENDING_KEY = 'barbearia.pendingAppointment';

function newKey() {
  return `appointment-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

async function nativeStorage(): Promise<AppointmentStorage> {
  return import('expo-secure-store');
}

async function pending(storage?: AppointmentStorage) {
  const resolvedStorage = storage ?? (await nativeStorage());
  const value = await resolvedStorage.getItemAsync(PENDING_KEY);

  if (!value) return null;

  try {
    return JSON.parse(value) as PendingAttempt;
  } catch {
    await resolvedStorage.deleteItemAsync(PENDING_KEY);

    return null;
  }
}

async function clear(key: string, storage?: AppointmentStorage) {
  const resolvedStorage = storage ?? (await nativeStorage());
  const current = await pending(resolvedStorage);

  if (current?.key === key) await resolvedStorage.deleteItemAsync(PENDING_KEY);
}

async function submitAppointment(
  client: AuthenticatedClient,
  request: AppointmentRequest,
  storage?: AppointmentStorage,
) {
  const resolvedStorage = storage ?? (await nativeStorage());
  const current = await pending(resolvedStorage);

  if (await hasPendingAppointmentChange(resolvedStorage))
    throw new Error(
      'Existe uma alteração incerta. Recupere em Meus agendamentos antes de criar outra reserva.',
    );

  if (current && JSON.stringify(current.request) !== JSON.stringify(request))
    throw new Error(
      'Existe uma confirmação anterior incerta. Recupere essa tentativa em Meus agendamentos antes de iniciar outra.',
    );

  const attempt = current ?? { key: newKey(), request };

  if (!current) await resolvedStorage.setItemAsync(PENDING_KEY, JSON.stringify(attempt));

  try {
    const result = await client.request<Appointment>('/appointments', request, 'POST', {
      'Idempotency-Key': attempt.key,
    });

    await clear(attempt.key, resolvedStorage);

    return result;
  } catch (error) {
    if (error instanceof ApiError && error.status >= 400 && error.status < 500)
      await clear(attempt.key, resolvedStorage);

    throw error;
  }
}

async function recoverCreation(client: AuthenticatedClient, storage?: AppointmentStorage) {
  const resolvedStorage = storage ?? (await nativeStorage());
  const attempt = await pending(resolvedStorage);

  if (!attempt) return null;

  try {
    const result = await client.request<Appointment>(`/appointments/attempts/${attempt.key}`);
    await clear(attempt.key, resolvedStorage);

    return result;
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 404) throw error;
  }

  try {
    const result = await client.request<Appointment>('/appointments', attempt.request, 'POST', {
      'Idempotency-Key': attempt.key,
    });

    await clear(attempt.key, resolvedStorage);

    return result;
  } catch (error) {
    if (error instanceof ApiError && error.status >= 400 && error.status < 500)
      await clear(attempt.key, resolvedStorage);

    throw error;
  }
}

export async function hasPendingAppointment(storage?: AppointmentStorage) {
  return (await pending(storage)) !== null;
}

export function listAppointments(client: AuthenticatedClient, scope: 'upcoming' | 'history') {
  return client.request<Appointment[]>(`/appointments?scope=${scope}`);
}

export function appointmentDetail(client: AuthenticatedClient, id: string) {
  return client.request<Appointment>(`/appointments/${id}`);
}

/** Horários livres para reagendar a reserva numa data civil da unidade. */
export function rescheduleSlots(client: AuthenticatedClient, id: string, date: string) {
  return client.request<Availability>(`/appointments/${id}/slots?date=${encodeURIComponent(date)}`);
}

type AppointmentChange = {
  id: string;
  action: 'cancel' | 'reschedule';
  body: { reason?: string; startAt?: string };
};
type PendingChange = AppointmentChange & { key: string };
const CHANGE_KEY = 'barbearia.pendingAppointmentChange';

async function clearChange(key: string, store: AppointmentStorage) {
  const saved = await store.getItemAsync(CHANGE_KEY);

  if (saved && (JSON.parse(saved) as PendingChange).key === key) {
    await store.deleteItemAsync(CHANGE_KEY);
  }
}

async function submitChange(
  client: AuthenticatedClient,
  change: AppointmentChange,
  storage?: AppointmentStorage,
) {
  const store = storage ?? (await nativeStorage());
  const saved = await store.getItemAsync(CHANGE_KEY);
  const existing = saved ? (JSON.parse(saved) as PendingChange) : null;

  if (await hasPendingAppointment(store))
    throw new Error(
      'Existe uma confirmação incerta. Recupere em Meus agendamentos antes de alterar outra reserva.',
    );

  if (
    existing &&
    JSON.stringify({ id: existing.id, action: existing.action, body: existing.body }) !==
      JSON.stringify(change)
  ) {
    throw new Error(
      'Existe uma alteração incerta. Recupere a tentativa anterior antes de continuar.',
    );
  }

  const attempt = existing ?? { ...change, key: newKey() };

  if (!existing) await store.setItemAsync(CHANGE_KEY, JSON.stringify(attempt));

  try {
    const result = await client.request<Appointment>(
      `/appointments/${attempt.id}/${attempt.action}`,
      attempt.body,
      'POST',
      { 'Idempotency-Key': attempt.key },
    );
    await clearChange(attempt.key, store);

    return result;
  } catch (error) {
    if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
      await clearChange(attempt.key, store);
    }

    throw error;
  }
}

async function recoverChange(client: AuthenticatedClient, storage?: AppointmentStorage) {
  const store = storage ?? (await nativeStorage());
  const saved = await store.getItemAsync(CHANGE_KEY);

  if (!saved) return null;

  const { id, action, body } = JSON.parse(saved) as PendingChange;

  return submitChange(client, { id, action, body }, store);
}

export async function hasPendingAppointmentChange(storage?: AppointmentStorage) {
  const store = storage ?? (await nativeStorage());

  return (await store.getItemAsync(CHANGE_KEY)) !== null;
}

// One in-flight mutation per authenticated client prevents two taps from saving different keys.
const submitting = new WeakSet<AuthenticatedClient>();

async function singleAttempt<T>(
  client: AuthenticatedClient,
  action: (scoped: AuthenticatedClient) => Promise<T>,
) {
  if (submitting.has(client))
    throw new Error('Uma tentativa já está em andamento. Aguarde o resultado.');

  submitting.add(client);
  const ownerId = client.getSnapshot?.().user?.id;
  const scoped: AuthenticatedClient = {
    request: async <R>(
      path: string,
      body?: unknown,
      method?: string,
      headers?: Record<string, string>,
    ) => {
      const current = client.getSnapshot?.();
      if (current && current.user?.id !== ownerId) {
        if (current.status === 'error' || current.status === 'loading')
          throw new ApiError(0, 'Verifique a sessão e recupere a tentativa antes de enviar outra.');
        throw new ApiError(
          401,
          'A conta mudou durante a tentativa. A operação anterior não foi enviada.',
        );
      }

      return client.request<R>(path, body, method, headers);
    },
  };

  try {
    return await action(scoped);
  } finally {
    submitting.delete(client);
  }
}

export function createAppointment(
  client: AuthenticatedClient,
  request: AppointmentRequest,
  storage?: AppointmentStorage,
) {
  return singleAttempt(client, (scoped) => submitAppointment(scoped, request, storage));
}

export function recoverAppointment(client: AuthenticatedClient, storage?: AppointmentStorage) {
  return singleAttempt(client, (scoped) => recoverCreation(scoped, storage));
}

export function changeAppointment(
  client: AuthenticatedClient,
  change: AppointmentChange,
  storage?: AppointmentStorage,
) {
  return singleAttempt(client, (scoped) => submitChange(scoped, change, storage));
}

export function recoverAppointmentChange(
  client: AuthenticatedClient,
  storage?: AppointmentStorage,
) {
  return singleAttempt(client, (scoped) => recoverChange(scoped, storage));
}
