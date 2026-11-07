import { useQuery } from '@tanstack/react-query';
import { catalogRequest, type Establishment, type Professional, type Service } from '../catalog';
import { keys } from '../query-keys';

export function useCatalog() {
  return useQuery({
    queryKey: keys.catalog(),
    queryFn: async () => {
      const [establishment, services, professionals] = await Promise.all([
        catalogRequest<Establishment>('establishment'),
        catalogRequest<Service[]>('services'),
        catalogRequest<Professional[]>('professionals'),
      ]);

      return { establishment, services, professionals };
    },
    staleTime: 60_000,
  });
}
