'use client';

import { useEffect } from 'react';
import { isSessionError } from '../../../../lib/api';
import { useCategories } from '../../../../lib/hooks/use-catalog';
import { ErrorBanner } from '../../../_components/feedback';
import { PageHeader } from '../../../_components/panel-ui';
import { CategoryManager } from '../../_components/catalog/category-manager';
import { useSession } from '../../_components/user-context';

export function CategoriesManager() {
  const { onSessionExpired } = useSession();
  const query = useCategories();

  useEffect(() => {
    if (query.error && isSessionError(query.error)) onSessionExpired();
  }, [query.error, onSessionExpired]);

  return (
    <div className="min-h-[calc(100dvh-48px)] bg-muted text-base leading-6">
      <PageHeader
        title="Categorias"
        subtitle="Agrupam os serviços da rede e servem de filtro no aplicativo."
      />
      <div className="panel-content grid gap-4">
        {query.isPending && (
          <p role="status" className="text-muted-foreground">
            Carregando categorias…
          </p>
        )}
        <ErrorBanner
          error={query.isError ? (query.error?.message ?? '') : ''}
          onRetry={query.isError ? () => void query.refetch() : undefined}
        />
        {query.data && (
          <CategoryManager categories={query.data} onSessionExpired={onSessionExpired} />
        )}
      </div>
    </div>
  );
}
