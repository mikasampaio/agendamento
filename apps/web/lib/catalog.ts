import { ApiError, api, manager } from './api';

export type Establishment = { name: string; address: string; phone: string; timezone: string };
export type Service = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  durationMinutes: number;
  active: boolean;
  futureReservationCount?: number;
};
export type Professional = {
  id: string;
  name: string;
  bio: string;
  active: boolean;
  futureReservationCount?: number;
  serviceIds: string[];
};
export type ServiceInput = Omit<Service, 'id' | 'futureReservationCount'>;
export type ProfessionalInput = Omit<Professional, 'id' | 'futureReservationCount'>;
export type TimeInterval = { start: string; end: string };
export type AvailabilityConfiguration = {
  weekly: { weekday: number; intervals: TimeInterval[] }[];
  blocks: { date: string; start: string; end: string; reason: string }[];
};

export const CATALOG_CHANGED = 'barbearia.catalogChanged';

function notifyChange(method: string) {
  if (method !== 'GET' && typeof window !== 'undefined')
    window.dispatchEvent(new Event(CATALOG_CHANGED));
}

export async function catalogRequest<T>(path: string, body?: unknown, method = 'GET'): Promise<T> {
  try {
    const result = await api<T>(`/management/catalog/${path}`, body, method);
    notifyChange(method);

    return result;
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;

    await manager();

    const result = await api<T>(`/management/catalog/${path}`, body, method);
    notifyChange(method);

    return result;
  }
}

export async function availabilityRequest<T>(
  professionalId: string,
  body?: unknown,
  method = 'GET',
): Promise<T> {
  try {
    const result = await api<T>(
      `/management/availability/professionals/${professionalId}`,
      body,
      method,
    );
    notifyChange(method);

    return result;
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;

    await manager();

    const result = await api<T>(
      `/management/availability/professionals/${professionalId}`,
      body,
      method,
    );
    notifyChange(method);

    return result;
  }
}

export const money = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
