import { useQuery } from '@tanstack/react-query';
import { appointmentRequest, type DailyAgenda } from '../appointments';
import { keys } from '../query-keys';

export function useAgenda(filters: {
  date: string;
  page: number;
  professionalId: string;
  status: string;
}) {
  return useQuery({
    queryKey: keys.agenda(filters),
    queryFn: () => {
      const params = new URLSearchParams({
        date: filters.date,
        page: String(filters.page),
        pageSize: '20',
      });

      if (filters.professionalId) params.set('professionalId', filters.professionalId);
      if (filters.status) params.set('status', filters.status);

      return appointmentRequest<DailyAgenda>(`?${params}`);
    },
    enabled: !!filters.date,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
  });
}
