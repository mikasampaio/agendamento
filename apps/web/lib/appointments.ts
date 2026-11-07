import { ApiError, api, manager } from './api';

export type AppointmentStatus = 'CONFIRMED' | 'CANCELLED' | 'COMPLETED' | 'NO_SHOW';
export type ClientOption = { id: string; name: string; phone: string; email: string };
export type Page<T> = { page: number; pageSize: number; total: number } & T;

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
  walkInContact: { name: string; phone: string } | null;
  catalogWarnings: ('SERVICE_INACTIVE' | 'PROFESSIONAL_INACTIVE')[];
  allowedActions: { cancel: boolean; reschedule: boolean; finish: boolean };
  events: {
    id: string;
    type: 'CREATED' | 'CANCELLED' | 'RESCHEDULED' | 'COMPLETED' | 'NO_SHOW';
    previousStatus: AppointmentStatus | null;
    newStatus: AppointmentStatus | null;
    actorUser: { name: string; role: 'CLIENT' | 'MANAGER' };
    reason: string | null;
    previousStartAt: string | null;
    previousEndAt: string | null;
    newStartAt: string | null;
    newEndAt: string | null;
    actorUserId: string;
    createdAt: string;
  }[];
};
export type ManagementAppointmentSummary = Omit<
  ManagementAppointment,
  'client' | 'walkInContact' | 'events'
> & { client: Pick<ClientOption, 'id' | 'name'> | null; walkInContact: { name: string } | null };

export type DailyAgenda = Page<{
  date: string;
  timezone: string;
  appointments: ManagementAppointmentSummary[];
}>;

export type Slots = {
  date: string;
  timezone: string;
  slots: { startAt: string; localTime: string }[];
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
