import { ApiError, api, manager } from './api';

export type ManagementAppointment = {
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
  client: { id: string; name: string; phone: string; email: string } | null;
  events: {
    id: string;
    type: 'CREATED' | 'CANCELLED' | 'RESCHEDULED';
    reason: string | null;
    previousStartAt: string | null;
    previousEndAt: string | null;
    newStartAt: string | null;
    newEndAt: string | null;
    actorUserId: string;
    createdAt: string;
  }[];
};
export type DailyAgenda = {
  date: string;
  timezone: string;
  appointments: ManagementAppointment[];
};

export async function appointmentRequest<T>(
  path: string,
  body?: unknown,
  method = 'GET',
  key?: string,
): Promise<T> {
  try {
    return await api<T>(
      `/management/appointments${path}`,
      body,
      method,
      key ? { 'Idempotency-Key': key } : {},
    );
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;

    await manager();

    return api<T>(
      `/management/appointments${path}`,
      body,
      method,
      key ? { 'Idempotency-Key': key } : {},
    );
  }
}
