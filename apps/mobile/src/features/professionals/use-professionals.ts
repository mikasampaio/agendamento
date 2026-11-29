import { useState } from 'react';
import { useCatalogQuery } from '../../hooks';
import { matchesSearch } from '../../lib/text';
import { getProfessionals } from '../../services/catalog';
import type { Unit } from '../../units';

/** Lista de profissionais da unidade com busca por nome e os dados de preço "a partir de". */
export function useProfessionals(unit: Unit) {
  const [search, setSearch] = useState('');

  const query = useCatalogQuery(`professionals?unitId=${unit.id}`, (signal) =>
    getProfessionals(unit.id, signal),
  );

  const professionals = query.data?.professionals.filter((professional) =>
    matchesSearch(professional.name, search),
  );

  return {
    query,
    search,
    professionals,
    services: query.data?.services ?? [],
    today: query.data?.policy.today,
    onSearch: setSearch,
    onRetry: () => void query.refetch(),
  };
}
