'use client';

import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { AlertDialogFooter } from '../../../../components/ui/alert-dialog';
import { Button } from '../../../../components/ui/button';
import { isSessionError } from '../../../../lib/api';
import type { Category } from '../../../../lib/catalog';
import { useCategories } from '../../../../lib/hooks/use-catalog';
import { useCategoryWrite } from '../../../../lib/hooks/use-catalog-mutations';
import { ErrorBanner } from '../../../_components/feedback';
import { PanelDialog } from '../../../_components/panel-dialog';
import { ActiveBadge, PageHeader } from '../../../_components/panel-ui';
import { CatalogActions } from '../../_components/catalog/catalog-actions';
import { CategoryEditor } from '../../_components/catalog/category-editor';
import { useSession } from '../../_components/user-context';

export function CategoriesManager() {
  const { onSessionExpired } = useSession();
  const query = useCategories();
  const write = useCategoryWrite();
  const busy = write.isPending;

  const [editor, setEditor] = useState<Category | null | undefined>();
  const [deactivating, setDeactivating] = useState<Category | null>(null);

  useEffect(() => {
    if (query.error && isSessionError(query.error)) onSessionExpired();
  }, [query.error, onSessionExpired]);

  const error =
    write.isError && !isSessionError(write.error)
      ? write.error instanceof Error
        ? write.error.message
        : 'Não foi possível concluir.'
      : '';

  const categories = query.data ?? [];

  function save(path: string, body: unknown, method: 'POST' | 'PATCH', after: () => void) {
    if (busy) return;

    write.mutate(
      { path, body, method },
      {
        onSuccess: () => {
          toast.success('Categoria salva.');
          after();
        },
        onError: (cause) => {
          if (isSessionError(cause)) onSessionExpired();
          else toast.error(cause instanceof Error ? cause.message : 'Não foi possível concluir.');
        },
      },
    );
  }

  function toggle(category: Category) {
    write.reset();

    // Reativar é direto; desativar pede confirmação (preserva as atribuições dos serviços).
    if (category.active) setDeactivating(category);
    else
      save(`categories/${category.id}`, { name: category.name, active: true }, 'PATCH', () => {});
  }

  return (
    <div className="min-h-[calc(100dvh-48px)] bg-muted text-base leading-6">
      <PageHeader
        title="Categorias"
        subtitle="Agrupam os serviços da rede e servem de filtro no aplicativo."
      >
        <Button
          type="button"
          className="primary-action min-h-12! text-base!"
          disabled={query.isPending || busy}
          onClick={() => {
            write.reset();
            setEditor(null);
          }}
        >
          <Plus className="size-5" aria-hidden="true" />
          Nova categoria
        </Button>
      </PageHeader>

      <div className="panel-content grid gap-4">
        <ErrorBanner
          error={query.isError ? (query.error?.message ?? error) : error}
          onRetry={query.isError ? () => void query.refetch() : undefined}
        />

        {query.isPending && (
          <p role="status" className="text-muted-foreground">
            Carregando categorias…
          </p>
        )}

        {!query.isPending && !categories.length && (
          <p role="status" className="text-muted-foreground">
            Nenhuma categoria cadastrada.
          </p>
        )}

        {!!categories.length && (
          <div className="overflow-hidden rounded-xl border bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left">
                <caption className="sr-only">Categorias da rede</caption>
                <thead className="bg-[#faf8f3] text-sm text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Categoria
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Situação
                    </th>
                    <th scope="col" className="w-16 px-5 py-3">
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {categories.map((category) => (
                    <tr
                      key={category.id}
                      className={
                        category.active
                          ? 'transition hover:bg-[#faf8f3]'
                          : 'bg-muted/30 opacity-60 transition hover:opacity-100'
                      }
                    >
                      <td className="px-5 py-4 font-semibold">{category.name}</td>
                      <td className="px-5 py-4">
                        <ActiveBadge active={category.active} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <CatalogActions
                          name={category.name}
                          active={category.active}
                          busy={busy}
                          onEdit={() => {
                            write.reset();
                            setEditor(category);
                          }}
                          onToggle={() => toggle(category)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {editor !== undefined && (
        <PanelDialog
          title={editor ? 'Editar categoria' : 'Nova categoria'}
          subtitle="Categorias ativas aparecem como filtro no aplicativo."
          locked={busy}
          onClose={() => setEditor(undefined)}
        >
          <ErrorBanner error={error} />
          <CategoryEditor
            key={editor?.id ?? 'new'}
            category={editor}
            busy={busy}
            cancel={() => setEditor(undefined)}
            save={(input) =>
              save(
                editor ? `categories/${editor.id}` : 'categories',
                input,
                editor ? 'PATCH' : 'POST',
                () => setEditor(undefined),
              )
            }
          />
        </PanelDialog>
      )}

      {deactivating && (
        <PanelDialog
          confirm
          title="Desativar categoria?"
          locked={busy}
          onClose={() => setDeactivating(null)}
        >
          <p>
            {deactivating.name} deixará de aparecer como filtro no aplicativo. Os serviços mantêm a
            categoria e você pode reativá-la depois.
          </p>
          <ErrorBanner error={error} />
          <AlertDialogFooter>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              disabled={busy}
              onClick={() => setDeactivating(null)}
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="rounded-full"
              disabled={busy}
              onClick={() =>
                save(
                  `categories/${deactivating.id}`,
                  { name: deactivating.name, active: false },
                  'PATCH',
                  () => setDeactivating(null),
                )
              }
            >
              {busy ? 'Desativando…' : 'Desativar categoria'}
            </Button>
          </AlertDialogFooter>
        </PanelDialog>
      )}
    </div>
  );
}
