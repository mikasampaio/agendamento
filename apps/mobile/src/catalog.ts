import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';

export type Establishment = { name: string; address: string; phone: string; timezone: string };
export type Service = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  durationMinutes: number;
};
export type Professional = { id: string; name: string; bio: string };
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
  slots: { startAt: string; endAt: string; localTime: string }[];
};

export async function publicRequest<T>(path: string, signal?: AbortSignal): Promise<T> {
  const base = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3001';
  let response: Response;

  try {
    response = await fetch(`${base}/catalog/${path}`, { signal, cache: 'no-store' });
  } catch {
    throw new Error('Sem conexão com o catálogo. Tente atualizar.');
  }

  const body = await response.json().catch(() => ({}));

  if (!response.ok) throw new Error(body.message ?? 'Não foi possível carregar o catálogo.');

  return body;
}

export async function availabilityRequest<T>(path: string, signal?: AbortSignal): Promise<T> {
  const base = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3001';
  let response: Response;

  try {
    response = await fetch(`${base}/availability/${path}`, { signal, cache: 'no-store' });
  } catch {
    throw new Error('Sem conexão com a disponibilidade. Tente atualizar.');
  }

  const body = await response.json().catch(() => ({}));

  if (!response.ok) throw new Error(body.message ?? 'Não foi possível consultar os horários.');

  return body;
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
