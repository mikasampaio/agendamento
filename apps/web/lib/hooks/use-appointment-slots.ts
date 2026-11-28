import { useQuery } from '@tanstack/react-query';
import { appointmentRequest, type Slots } from '../appointments';
import { keys } from '../query-keys';

/** Horários para reagendar uma reserva; consulta assim que houver data escolhida. */
export function useAppointmentSlots(appointmentId: string | null, date: string) {
  return useQuery({
    queryKey: keys.appointmentSlots(appointmentId ?? '', date),
    queryFn: () =>
      appointmentRequest<Slots>(`/${appointmentId}/slots?date=${encodeURIComponent(date)}`),
    enabled: !!appointmentId && !!date,
    staleTime: 0,
  });
}
