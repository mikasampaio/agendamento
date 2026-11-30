import { useState } from 'react';
import { useCatalogQuery } from '../../hooks';
import { matchesSearch } from '../../lib/text';
import { getHome } from '../../services/catalog';
import type { Unit } from '../../units';
import { unitPath } from '../../units';

/** Busca geral da unidade: termo + categoria sobre os serviços e profissionais (mesmo cache da Home). */
export function useSearch(unit: Unit) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>();

  const query = useCatalogQuery(unitPath('home', unit.id), (signal) => getHome(unit.id, signal));

  const services = query.data?.services.filter(
    (service) =>
      matchesSearch(service.name, search) && (!category || service.categoryId === category),
  );

  const professionals = query.data?.professionals.filter((professional) =>
    matchesSearch(professional.name, search),
  );

  return {
    query,
    search,
    category,
    services,
    professionals,
    onSearch: setSearch,
    onCategory: setCategory,
    onRetry: () => void query.refetch(),
  };
}
