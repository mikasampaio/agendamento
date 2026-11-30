import { useQuery } from '@tanstack/react-query';
import { appointmentRequest } from '../appointments';
import { keys } from '../query-keys';
import { useUnitId } from '../unit-context';

export type Overview = {
  clients: number;
  revenueTodayCents: number;
  topServices: { serviceId: string; name: string; count: number }[];
};

/** Resumo do painel para a unidade: clientes da rede, faturamento do dia e top serviços. */
export function useOverview() {
  const unitId = useUnitId();

  return useQuery({
    queryKey: keys.overview(unitId),
    queryFn: () => appointmentRequest<Overview>(`/overview?unitId=${unitId}`),
    staleTime: 30_000,
  });
}
