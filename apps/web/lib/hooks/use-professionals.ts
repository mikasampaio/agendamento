import { useQuery } from '@tanstack/react-query';
import { catalogRequest, type Professional } from '../catalog';
import { keys } from '../query-keys';

export function useProfessionals() {
  return useQuery({
    queryKey: keys.professionals(),
    queryFn: () => catalogRequest<Professional[]>('professionals'),
    staleTime: 60_000,
  });
}
