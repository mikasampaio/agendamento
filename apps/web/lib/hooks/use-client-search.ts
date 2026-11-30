import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { ClientOption, Page } from '../appointments';
import { clientRequest } from '../clients';

/** Busca paginada de contas CLIENT (somente gestor); só consulta com 2+ caracteres. */
export function useClientSearch(search: string, page: number) {
  const term = search.trim();

  return useQuery({
    queryKey: ['clients', term, page],
    queryFn: () =>
      clientRequest<Page<{ clients: ClientOption[] }>>(
        `?${new URLSearchParams({ search: term, page: String(page), pageSize: '5' })}`,
      ),
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}
