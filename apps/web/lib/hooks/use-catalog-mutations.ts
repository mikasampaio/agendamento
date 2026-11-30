import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  type Category,
  catalogRequest,
  type Establishment,
  type EstablishmentInput,
  type ManagedPromotion,
  type Professional,
  type PromotionInput,
  type Service,
} from '../catalog';
import { keys } from '../query-keys';
import { useUnitId } from '../unit-context';
import { withUnit } from '../units';

type Catalog = {
  establishment: Establishment;
  services: Service[];
  professionals: Professional[];
  categories: Category[];
};

export type CatalogWrite = {
  path: string;
  body: unknown;
  method: 'POST' | 'PATCH';
};

/**
 * Cria/edita/ativa serviços e profissionais. Ao concluir, invalida catálogo, lista de profissionais
 * e agenda (avisos de desativação dependem do catálogo). A mutação só termina após a invalidação.
 */
export function useCatalogWrite() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ path, body, method }: CatalogWrite) =>
      catalogRequest<unknown>(path, body, method),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['catalog'] }),
        queryClient.invalidateQueries({ queryKey: ['professionals'] }),
        queryClient.invalidateQueries({ queryKey: ['agenda'] }),
      ]),
  });
}

/**
 * Cria/renomeia/ativa categorias da rede (escrita exclusiva do dono na API). Categoria é da rede,
 * então invalida o catálogo de todas as unidades.
 */
export function useCategoryWrite() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      path,
      body,
      method,
    }: {
      path: string;
      body: unknown;
      method: 'POST' | 'PATCH';
    }) => catalogRequest<Category>(path, body, method),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['catalog'] }),
        queryClient.invalidateQueries({ queryKey: keys.categories() }),
      ]),
  });
}

function useEstablishmentMutation<TInput>(path: string) {
  const queryClient = useQueryClient();
  const unitId = useUnitId();

  return useMutation({
    mutationFn: (input: TInput) =>
      catalogRequest<Establishment>(withUnit(path, unitId), input, 'PATCH'),
    onSuccess: async (establishment) => {
      queryClient.setQueryData<Catalog>(keys.catalog(unitId), (current) =>
        current ? { ...current, establishment } : current,
      );

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.catalog(unitId) }),
        // Nome, endereço e fuso também aparecem no seletor de unidades.
        queryClient.invalidateQueries({ queryKey: keys.units() }),
        queryClient.invalidateQueries({ queryKey: keys.policy(unitId) }),
      ]);
    },
  });
}

export function useUpdateEstablishment() {
  return useEstablishmentMutation<EstablishmentInput>('establishment');
}

export function useUpdateTimezone() {
  return useEstablishmentMutation<{ timezone: string }>('establishment/timezone');
}

/** Promoções do serviço: ao concluir, o catálogo é recarregado (tabela e modal). */
export function useCreatePromotion(serviceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: PromotionInput) =>
      catalogRequest<ManagedPromotion>(`services/${serviceId}/promotions`, input, 'POST'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['catalog'] }),
  });
}

export function useDeletePromotion(serviceId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (promotionId: string) =>
      catalogRequest<null>(`services/${serviceId}/promotions/${promotionId}`, undefined, 'DELETE'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['catalog'] }),
  });
}
