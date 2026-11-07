import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { keys } from '../query-keys';

export function usePolicy() {
  return useQuery({
    queryKey: keys.policy(),
    queryFn: () => api<{ today: string }>('/availability/policy', undefined, 'GET'),
    staleTime: 5 * 60_000,
  });
}
