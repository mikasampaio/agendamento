import { useQuery } from '@tanstack/react-query';
import {
  type Category,
  catalogRequest,
  type Establishment,
  type Professional,
  type Service,
} from '../catalog';
import { keys } from '../query-keys';
import { useUnitId } from '../unit-context';
import { withUnit } from '../units';

export function useCatalog() {
  const unitId = useUnitId();

  return useQuery({
    queryKey: keys.catalog(unitId),
    queryFn: async () => {
      // Categorias são da rede (sem unitId), mas acompanham o catálogo da unidade em cache.
      const [establishment, services, professionals, categories] = await Promise.all([
        catalogRequest<Establishment>(withUnit('establishment', unitId)),
        catalogRequest<Service[]>(withUnit('services', unitId)),
        catalogRequest<Professional[]>(withUnit('professionals', unitId)),
        catalogRequest<Category[]>('categories'),
      ]);

      return { establishment, services, professionals, categories };
    },
    staleTime: 60_000,
  });
}

/** Categorias da rede (sem unidade); usada na página de gestão de categorias. */
export function useCategories() {
  return useQuery({
    queryKey: keys.categories(),
    queryFn: () => catalogRequest<Category[]>('categories'),
    staleTime: 60_000,
  });
}
