import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Professional } from '../catalog';
import { keys } from '../query-keys';
import { type ManagerAccount, managementRequest, type Unit, type UnitInput } from '../units';

export function useUnits(enabled = true) {
  return useQuery({
    queryKey: keys.units(),
    queryFn: () => managementRequest<Unit[]>('units'),
    enabled,
    staleTime: 60_000,
  });
}

export function useCreateUnit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UnitInput) => managementRequest<Unit>('units', input, 'POST'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.units() }),
  });
}

/** Desativar preserva reservas; agenda e catálogo da unidade continuam acessíveis no painel. */
export function useSetUnitActive() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ unitId, active }: { unitId: number; active: boolean }) =>
      managementRequest<Unit>(`units/${unitId}/active`, { active }, 'PATCH'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.units() }),
  });
}

export function useUnitManagers(unitId: number) {
  return useQuery({
    queryKey: keys.unitManagers(unitId),
    queryFn: () => managementRequest<ManagerAccount[]>(`units/${unitId}/managers`),
    staleTime: 0,
  });
}

export function useManagerAccounts() {
  return useQuery({
    queryKey: keys.managerAccounts(),
    queryFn: () => managementRequest<ManagerAccount[]>('managers'),
    staleTime: 60_000,
  });
}

export function useAssignManager(unitId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, assigned }: { userId: string; assigned: boolean }) =>
      managementRequest<null>(
        `units/${unitId}/managers/${userId}`,
        undefined,
        assigned ? 'PUT' : 'DELETE',
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.unitManagers(unitId) }),
  });
}

/** Mudança de unidade do profissional; a API recusa (409) se houver reservas futuras. */
export function useTransferProfessional() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ professionalId, unitId }: { professionalId: string; unitId: number }) =>
      managementRequest<Professional>(
        `catalog/professionals/${professionalId}/unit`,
        { unitId },
        'PATCH',
      ),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['catalog'] }),
        queryClient.invalidateQueries({ queryKey: ['professionals'] }),
      ]),
  });
}
