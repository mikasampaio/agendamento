import { useQuery } from '@tanstack/react-query';
import { catalogRequest, type Professional } from '../catalog';
import { keys } from '../query-keys';
import { useUnitId } from '../unit-context';
import { withUnit } from '../units';

export function useProfessionals() {
  const unitId = useUnitId();

  return useQuery({
    queryKey: keys.professionals(unitId),
    queryFn: () => catalogRequest<Professional[]>(withUnit('professionals', unitId)),
    staleTime: 60_000,
  });
}
