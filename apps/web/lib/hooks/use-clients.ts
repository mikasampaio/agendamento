import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  type ClientDetail,
  type ClientRow,
  type ClientsPage,
  type ClientUpdate,
  clientRequest,
  type NewClient,
  type NewPayment,
  type Payment,
} from '../clients';
import { keys } from '../query-keys';

/** Listagem paginada de clientes da rede (busca opcional) para a página de gestão. */
export function useClients(search: string, page: number) {
  const term = search.trim();

  return useQuery({
    queryKey: keys.clients(term, page),
    queryFn: () =>
      clientRequest<ClientsPage>(
        `?${new URLSearchParams({ search: term, page: String(page), pageSize: '10' })}`,
      ),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export function useClient(id: string | null) {
  return useQuery({
    queryKey: keys.client(id ?? ''),
    queryFn: () => clientRequest<ClientDetail>(`/${id}`),
    enabled: !!id,
    staleTime: 30_000,
  });
}

function useInvalidateClients() {
  const queryClient = useQueryClient();

  return (id?: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['clients'] }),
      id ? queryClient.invalidateQueries({ queryKey: keys.client(id) }) : Promise.resolve(),
    ]);
}

export function useCreateClient() {
  const invalidate = useInvalidateClients();

  return useMutation({
    mutationFn: (body: NewClient) => clientRequest<ClientRow>('', body, 'POST'),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateClient(id: string) {
  const invalidate = useInvalidateClients();

  return useMutation({
    mutationFn: (body: ClientUpdate) => clientRequest<ClientRow>(`/${id}`, body, 'PATCH'),
    onSuccess: () => invalidate(id),
  });
}

/** Ativa/desativa a partir da tabela (ação por linha, sem abrir o cliente). */
export function useSetClientActive() {
  const invalidate = useInvalidateClients();

  return useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) =>
      clientRequest<ClientRow>(`/${id}`, { active }, 'PATCH'),
    onSuccess: (_data, variables) => invalidate(variables.id),
  });
}

export function useCreatePayment(clientId: string) {
  const invalidate = useInvalidateClients();

  return useMutation({
    mutationFn: (body: NewPayment) => clientRequest<Payment>(`/${clientId}/payments`, body, 'POST'),
    onSuccess: () => invalidate(clientId),
  });
}

export function useDeletePayment(clientId: string) {
  const invalidate = useInvalidateClients();

  return useMutation({
    mutationFn: (paymentId: string) =>
      clientRequest<{ id: string }>(`/${clientId}/payments/${paymentId}`, undefined, 'DELETE'),
    onSuccess: () => invalidate(clientId),
  });
}
