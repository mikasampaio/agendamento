import { useQuery } from '@tanstack/react-query';
import { appointmentRequest, type ManagementAppointmentSummary, type Page } from '../appointments';
import { keys } from '../query-keys';
import { useUnitId } from '../unit-context';

export function useAttention(page: number) {
  const unitId = useUnitId();

  return useQuery({
    queryKey: keys.attention(unitId, page),
    queryFn: () =>
      appointmentRequest<Page<{ appointments: ManagementAppointmentSummary[] }>>(
        `/attention?unitId=${unitId}&page=${page}&pageSize=10`,
      ),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
  });
}
