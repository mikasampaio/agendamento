import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { keys } from '../query-keys';
import { useUnitId } from '../unit-context';

/** Política da rede com "hoje" e data máxima no fuso da unidade selecionada. */
export function usePolicy() {
  const unitId = useUnitId();

  return useQuery({
    queryKey: keys.policy(unitId),
    queryFn: () =>
      api<{
        timezone: string;
        today: string;
        maximumDate: string;
        minimumAdvanceMinutes: number;
        maximumAdvanceDays: number;
      }>(`/availability/policy?unitId=${unitId}`, undefined, 'GET'),
    staleTime: 5 * 60_000,
  });
}
