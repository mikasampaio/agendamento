import { useQuery } from '@tanstack/react-query';
import { appointmentRequest, type ManagementAppointment } from '../appointments';
import { keys } from '../query-keys';

export function useAppointment(id: string | null) {
  return useQuery({
    queryKey: keys.appointment(id ?? ''),
    queryFn: () => appointmentRequest<ManagementAppointment>(`/${id}`),
    enabled: !!id,
    staleTime: 0,
  });
}
