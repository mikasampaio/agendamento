import { useQuery } from '@tanstack/react-query';
import { catalogRequest, type Establishment, type Professional, type Service } from '../catalog';
import { keys } from '../query-keys';
import { useUnitId } from '../unit-context';
import { withUnit } from '../units';

export function useCatalog() {
  const unitId = useUnitId();

  return useQuery({
    queryKey: keys.catalog(unitId),
    queryFn: async () => {
      const [establishment, services, professionals] = await Promise.all([
        catalogRequest<Establishment>(withUnit('establishment', unitId)),
        catalogRequest<Service[]>(withUnit('services', unitId)),
        catalogRequest<Professional[]>(withUnit('professionals', unitId)),
      ]);

      return { establishment, services, professionals };
    },
    staleTime: 60_000,
  });
}
