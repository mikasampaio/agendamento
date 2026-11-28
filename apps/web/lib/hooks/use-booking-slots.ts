import { useQuery } from '@tanstack/react-query';
import { ApiError, api, manager } from '../api';
import type { Slots } from '../appointments';

export type ManagerSlotKind = 'SCHEDULE' | 'USUAL' | 'EXTRA';
export type ManagerSlots = Omit<Slots, 'slots'> & {
  slots: { startAt: string; localTime: string; kind: ManagerSlotKind }[];
};

async function managerSlots(path: string) {
  try {
    return await api<ManagerSlots>(path, undefined, 'GET');
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;

    await manager();

    return api<ManagerSlots>(path, undefined, 'GET');
  }
}

/**
 * Horários para o gestor criar uma reserva: dia inteiro, com o expediente, o horário habitual
 * (dia de folga) e encaixes fora do expediente. Preço da data incluído (promoção).
 * Consultar não garante o horário: a confirmação revalida bloqueios e conflitos no servidor.
 */
export function useBookingSlots(serviceId: string, professionalId: string, date: string) {
  return useQuery({
    queryKey: ['booking-slots', serviceId, professionalId, date],
    queryFn: () =>
      managerSlots(
        `/management/availability/slots?${new URLSearchParams({ serviceId, professionalId, date })}`,
      ),
    enabled: !!serviceId && !!professionalId && !!date,
    staleTime: 0,
  });
}
