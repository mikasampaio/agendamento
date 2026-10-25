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
  service: { id: string; name: string; priceCents: number; durationMinutes: number };
  professional: { id: string; name: string };
};
type PendingAttempt = { key: string; request: AppointmentRequest };
type AppointmentStorage = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};
type AuthenticatedClient = Pick<SessionClient, 'request'>;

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

export async function createAppointment(
  client: AuthenticatedClient,
  request: AppointmentRequest,
  storage?: AppointmentStorage,
) {
  const resolvedStorage = storage ?? (await nativeStorage());
  const current = await pending(resolvedStorage);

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
    if (!(error instanceof ApiError) || error.status !== 0)
      await clear(attempt.key, resolvedStorage);

    throw error;
  }
}

export async function recoverAppointment(
  client: AuthenticatedClient,
  storage?: AppointmentStorage,
) {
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
    if (!(error instanceof ApiError) || error.status !== 0)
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
