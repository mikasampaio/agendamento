import { ApiError, api, manager } from './api';

export type Establishment = { name: string; address: string; phone: string; timezone: string };
export type Service = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  durationMinutes: number;
  active: boolean;
};
export type Professional = {
  id: string;
  name: string;
  bio: string;
  active: boolean;
  serviceIds: string[];
};
export type ServiceInput = Omit<Service, 'id'>;
export type ProfessionalInput = Omit<Professional, 'id'>;
export type TimeInterval = { start: string; end: string };
export type AvailabilityConfiguration = {
  weekly: { weekday: number; intervals: TimeInterval[] }[];
  blocks: { date: string; start: string; end: string; reason: string }[];
};

export async function catalogRequest<T>(path: string, body?: unknown, method = 'GET'): Promise<T> {
  try {
    return await api<T>(`/management/catalog/${path}`, body, method);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;

    await manager();

    return api<T>(`/management/catalog/${path}`, body, method);
  }
}

export async function availabilityRequest<T>(
  professionalId: string,
  body?: unknown,
  method = 'GET',
): Promise<T> {
  try {
    return await api<T>(`/management/availability/professionals/${professionalId}`, body, method);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;

    await manager();

    return api<T>(`/management/availability/professionals/${professionalId}`, body, method);
  }
}

export const money = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
