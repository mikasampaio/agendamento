import type { BrazilianState } from './address';
import { ApiError, api, manager } from './api';

/** Visão de gestão. Campos estruturados ficam nulos enquanto o endereço legado não for editado. */
export type Establishment = {
  name: string;
  phone: string;
  timezone: string;
  /** Texto formatado pela API, exibido no app. */
  address: string;
  postalCode: string | null;
  street: string | null;
  number: string | null;
  complement: string;
  neighborhood: string | null;
  city: string | null;
  state: BrazilianState | null;
};

export type EstablishmentInput = {
  name: string;
  phone: string;
  postalCode: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: BrazilianState;
};
/** Promoção de serviço: datas civis no fuso da unidade, ambas inclusivas. */
export type Promotion = {
  kind: 'PERCENT' | 'AMOUNT';
  /** PERCENT: 1–100. AMOUNT: centavos. */
  value: number;
  startDate: string;
  endDate: string;
};
export type ManagedPromotion = Promotion & { id: string };
export type PromotionInput = Promotion;

export type Service = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  durationMinutes: number;
  active: boolean;
  /** Categoria da rede; nula quando o serviço não tem categoria. */
  categoryId: string | null;
  futureReservationCount?: number;
  /** Promoções não encerradas (fim ≥ hoje). */
  promotions?: ManagedPromotion[];
};

/** Categoria de serviço da rede (mesma marca em todas as unidades). */
export type Category = { id: string; name: string; active: boolean };
export type CategoryInput = { name: string; active: boolean };
export type Professional = {
  id: string;
  name: string;
  bio: string;
  active: boolean;
  futureReservationCount?: number;
  serviceIds: string[];
};
export type ServiceInput = Omit<Service, 'id' | 'futureReservationCount' | 'promotions'>;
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
