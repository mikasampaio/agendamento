import { useQuery } from '@tanstack/react-query';
import { appointmentRequest, type ManagementAppointmentSummary, type Page } from '../appointments';
import { keys } from '../query-keys';

export function useAttention(page: number) {
  return useQuery({
    queryKey: keys.attention(page),
    queryFn: () =>
      appointmentRequest<Page<{ appointments: ManagementAppointmentSummary[] }>>(
        `/attention?page=${page}&pageSize=10`,
      ),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
  });
}
