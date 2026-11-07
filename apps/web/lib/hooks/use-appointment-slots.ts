import { useQuery } from '@tanstack/react-query';
import { appointmentRequest, type Slots } from '../appointments';
import { keys } from '../query-keys';

export function useAppointmentSlots(appointmentId: string | null, date: string) {
  return useQuery({
    queryKey: keys.appointmentSlots(appointmentId ?? '', date),
    queryFn: () =>
      appointmentRequest<Slots>(`/${appointmentId}/slots?date=${encodeURIComponent(date)}`),
    enabled: false,
    staleTime: 0,
  });
}
