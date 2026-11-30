import { ApiError, api, manager } from './api';
import type { Page } from './appointments';

export type PaymentMethod = 'CASH' | 'CARD' | 'PIX' | 'OTHER';

export const PAYMENT_METHODS: Record<PaymentMethod, string> = {
  CASH: 'Dinheiro',
  CARD: 'Cartão',
  PIX: 'Pix',
  OTHER: 'Outro',
};

export type ClientRow = {
  id: string;
  name: string;
  email: string;
  phone: string;
  active: boolean;
};

export type ClientsPage = Page<{ clients: ClientRow[] }>;

export type Payment = {
  id: string;
  amountCents: number;
  method: PaymentMethod;
  paidOn: string;
  note: string | null;
  createdAt: string;
};

export type CompletedAppointment = {
  id: string;
  date: string;
  serviceName: string;
  priceCents: number;
  unitName: string;
};

export type ClientDetail = ClientRow & {
  notes: string | null;
  birthDate: string | null;
  createdAt: string;
  payments: Payment[];
  completedAppointments: CompletedAppointment[];
  totals: { paidTotalCents: number; completedCount: number; completedTotalCents: number };
};

export type NewClient = {
  name: string;
  email: string;
  phone: string;
  birthDate?: string;
  notes?: string;
};

export type ClientUpdate = Partial<{
  name: string;
  phone: string;
  email: string;
  birthDate: string | null;
  notes: string | null;
  active: boolean;
}>;

export type NewPayment = {
  amountCents: number;
  method: PaymentMethod;
  paidOn: string;
  note?: string;
};

/** Chamadas de gestão de clientes; renova a sessão de gestor uma vez em 401, como os outros. */
export async function clientRequest<T>(path: string, body?: unknown, method = 'GET'): Promise<T> {
  try {
    return await api<T>(`/management/clients${path}`, body, method);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;

    await manager();

    return api<T>(`/management/clients${path}`, body, method);
  }
}
