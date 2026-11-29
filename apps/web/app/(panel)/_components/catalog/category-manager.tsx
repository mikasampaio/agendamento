'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Input } from '../../../../components/ui/input';
import { Switch } from '../../../../components/ui/switch';
import { Button } from '../../../../components/ui/button';
import { isSessionError } from '../../../../lib/api';
import type { Category } from '../../../../lib/catalog';
import { useCategoryWrite } from '../../../../lib/hooks/use-catalog-mutations';
import { ErrorBanner } from '../../../_components/feedback';

/** Gestão das categorias da rede (exclusiva do dono na API). Desativar preserva as atribuições. */
export function CategoryManager({
  categories,
  onSessionExpired,
}: {
  categories: Category[];
  onSessionExpired: () => void;
}) {
  const write = useCategoryWrite();
  const busy = write.isPending;

  const [newName, setNewName] = useState('');
  const [names, setNames] = useState<Record<string, string>>({});

  const error =
    write.isError && !isSessionError(write.error)
      ? write.error instanceof Error
        ? write.error.message
        : 'Não foi possível concluir.'
      : '';

  function run(path: string, body: unknown, method: 'POST' | 'PATCH', onDone?: () => void) {
    if (busy) return;

    write.mutate(
      { path, body, method },
      {
        onSuccess: () => {
          toast.success('Categoria salva.');
          onDone?.();
        },
        onError: (cause) => {
          if (isSessionError(cause)) onSessionExpired();
        },
      },
    );
  }

  const nameOf = (category: Category) => names[category.id] ?? category.name;

  return (
    <div className="grid gap-4 text-base leading-6">
      <ErrorBanner error={error} />

      <form
        className="flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();

          const name = newName.trim();

          if (name.length >= 2) run('categories', { name, active: true }, 'POST', () => setNewName(''));
        }}
      >
        <Input
          aria-label="Nova categoria"
          placeholder="Nova categoria"
          maxLength={100}
          value={newName}
          disabled={busy}
          onChange={(event) => setNewName(event.target.value)}
        />
        <Button type="submit" variant="outline" disabled={busy || newName.trim().length < 2}>
          Adicionar
        </Button>
      </form>

      {categories.length === 0 ? (
        <p className="text-muted-foreground">Nenhuma categoria ainda.</p>
      ) : (
        <ul className="grid gap-2">
          {categories.map((category) => {
            const edited = nameOf(category).trim();
            const renamed = edited !== category.name && edited.length >= 2;

            return (
              <li
                key={category.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3"
              >
                <Input
                  aria-label={`Nome da categoria ${category.name}`}
                  maxLength={100}
                  value={nameOf(category)}
                  disabled={busy}
                  className="min-w-40 flex-1"
                  onChange={(event) =>
                    setNames((current) => ({ ...current, [category.id]: event.target.value }))
                  }
                />

                {renamed && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      run(`categories/${category.id}`, { name: edited, active: category.active }, 'PATCH')
                    }
                  >
                    Salvar nome
                  </Button>
                )}

                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Switch
                    checked={category.active}
                    disabled={busy}
                    onCheckedChange={(active) =>
                      run(`categories/${category.id}`, { name: category.name, active }, 'PATCH')
                    }
                  />
                  Ativa
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
