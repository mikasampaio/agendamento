import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';

export type Establishment = { name: string; address: string; phone: string; timezone: string };
/** Promoção vigente ou agendada: datas civis no fuso da barbearia, ambas inclusivas. */
export type Promotion = {
  kind: 'PERCENT' | 'AMOUNT';
  value: number;
  startDate: string;
  endDate: string;
};
export type Service = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  durationMinutes: number;
  promotions: Promotion[];
};
/** Preço calculado pela API para atendimentos numa data (promoção incluída). */
export type Pricing = {
  listPriceCents: number;
  discountCents: number;
  priceCents: number;
  promotion: Promotion | null;
};
export type Professional = { id: string; name: string; bio: string };
/** `GET /catalog/professionals`: ativos com ao menos um serviço reservável. */
export type ProfessionalSummary = Professional & { serviceIds: string[] };
/** `GET /catalog/professionals/:id`: perfil com os serviços reserváveis. */
export type ProfessionalProfile = Professional & { services: Service[] };
export type Selection = { service: Service; professional: Professional };
export type AvailabilityPolicy = {
  timezone: string;
  minimumAdvanceMinutes: number;
  maximumAdvanceDays: number;
  today: string;
  maximumDate: string;
};
export type Availability = {
  date: string;
  timezone: string;
  serviceId: string;
  professionalId: string;
  durationMinutes: number;
  pricing: Pricing | null;
  slots: { startAt: string; endAt: string; localTime: string }[];
};

async function publicGet<T>(prefix: string, path: string, signal?: AbortSignal): Promise<T> {
  const base = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3001';
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, 10_000);
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) abort();

  try {
    const response = await fetch(`${base}/${prefix}/${path}`, {
      signal: controller.signal,
      cache: 'no-store',
    });
    const body = await response.json().catch(() => {
      if (response.ok) throw new Error('Resposta incompleta. Tente atualizar novamente.');

      return {};
    });

    if (!response.ok)
      throw new Error(
        typeof body.message === 'string' ? body.message : 'Não foi possível consultar os dados.',
      );

    return body;
  } catch (error) {
    if (controller.signal.aborted || error instanceof TypeError)
      throw new Error('Sem conexão ou tempo esgotado. Tente atualizar novamente.');

    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

export function publicRequest<T>(path: string, signal?: AbortSignal): Promise<T> {
  return publicGet<T>('catalog', path, signal);
}

export function availabilityRequest<T>(path: string, signal?: AbortSignal): Promise<T> {
  return publicGet<T>('availability', path, signal);
}

export function useCatalogQuery<T>(path: string, load: (signal: AbortSignal) => Promise<T>) {
  const query = useQuery({
    queryKey: ['public-catalog', path],
    queryFn: ({ signal }) => load(signal),
    staleTime: 0,
  });
  const { refetch } = query;

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refetch();
    });

    return () => subscription.remove();
  }, [refetch]);

  return query;
}

export const money = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

export const demoStatus = (signal?: AbortSignal) =>
  publicGet<{ readOnly: boolean }>('demo', 'status', signal);
