'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '../../../../components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../../components/ui/tabs';
import { ApiError, isSessionError } from '../../../../lib/api';
import {
  type AvailabilityConfiguration,
  availabilityRequest,
  type Professional,
} from '../../../../lib/catalog';
import { useAvailabilityConfig } from '../../../../lib/hooks/use-availability-config';
import { keys } from '../../../../lib/query-keys';
import { ErrorBanner } from '../../../_components/feedback';
import { BlocksList } from './blocks-list';
import { WeeklySchedule } from './weekly-schedule';

type Weekly = AvailabilityConfiguration['weekly'];
type Blocks = AvailabilityConfiguration['blocks'];

function saveErrorMessage(cause: unknown) {
  if (cause instanceof ApiError && cause.status === 409) {
    const details = cause.details as { conflicts?: unknown[] } | undefined;

    return `${cause.message} ${details?.conflicts?.length ?? 0} conflito(s) encontrado(s).`;
  }

  return cause instanceof Error ? cause.message : 'Não foi possível salvar.';
}

// Abas independentes de `.panel-main` (também usadas dentro de modal). Os `!` vencem o estilo
// global de botões do painel (panel.css, fora de camadas) quando renderizadas na página.
const tabTrigger =
  'h-14! min-h-0! flex-none rounded-none! border-0! bg-transparent! px-1! text-base! font-medium text-muted-foreground! shadow-none! after:hidden hover:bg-transparent! hover:text-foreground! data-[state=active]:text-foreground! data-[state=active]:shadow-[inset_0_-2px_0_var(--color-primary)]!';

export function AvailabilityEditor({
  professional,
  close,
  onLocked,
  onSessionExpired,
}: {
  professional: Professional;
  onLocked: (locked: boolean) => void;
  close?: () => void;
  onSessionExpired: () => void;
}) {
  const queryClient = useQueryClient();
  const configQuery = useAvailabilityConfig(professional.id);

  const [tab, setTab] = useState<'weekly' | 'blocks'>('weekly');
  const [weeklyDirty, setWeeklyDirty] = useState(false);

  const saveMutation = useMutation({
    mutationFn: (body: AvailabilityConfiguration) =>
      availabilityRequest<AvailabilityConfiguration>(professional.id, body, 'PUT'),
    onSuccess: (result, body) => {
      queryClient.setQueryData(keys.availability(professional.id), result);
      toast.success(
        body.blocks.length !== (saved?.blocks.length ?? 0)
          ? 'Bloqueios salvos.'
          : 'Expediente salvo.',
      );
    },
    onError: (cause) => {
      if (isSessionError(cause)) onSessionExpired();
    },
  });

  const saving = saveMutation.isPending;
  const saved = configQuery.data;

  useEffect(() => {
    onLocked(saving || weeklyDirty);

    return () => onLocked(false);
  }, [saving, weeklyDirty, onLocked]);

  useEffect(() => {
    if (configQuery.error && isSessionError(configQuery.error)) onSessionExpired();
  }, [configQuery.error, onSessionExpired]);

  const { mutateAsync } = saveMutation;

  const saveWeekly = useCallback(
    (weekly: Weekly) => mutateAsync({ weekly, blocks: saved?.blocks ?? [] }),
    [mutateAsync, saved],
  );

  const saveBlocks = useCallback(
    (blocks: Blocks) => mutateAsync({ weekly: saved?.weekly ?? [], blocks }),
    [mutateAsync, saved],
  );

  const saveError =
    saveMutation.isError && !isSessionError(saveMutation.error)
      ? saveErrorMessage(saveMutation.error)
      : '';

  return (
    <section
      aria-label={`Disponibilidade de ${professional.name}`}
      className="min-w-0 overflow-hidden rounded-xl border bg-white shadow-xs"
    >
      <Tabs
        className="gap-0"
        value={tab}
        onValueChange={(value) => {
          saveMutation.reset();
          setTab(value as typeof tab);
        }}
      >
        <div className="border-b px-5 md:px-6">
          <TabsList
            className="h-14! w-full justify-start gap-6 rounded-none bg-transparent p-0"
            variant="line"
          >
            <TabsTrigger className={tabTrigger} type="button" value="weekly" disabled={saving}>
              Expediente semanal
            </TabsTrigger>
            <TabsTrigger
              className={tabTrigger}
              type="button"
              value="blocks"
              disabled={saving || weeklyDirty}
              title={
                weeklyDirty ? 'Salve ou descarte o expediente antes de trocar de aba.' : undefined
              }
            >
              Bloqueios ({saved?.blocks.length ?? 0})
            </TabsTrigger>
          </TabsList>
        </div>

        {(configQuery.isPending || configQuery.isError || saveError || saveMutation.isSuccess) && (
          <div className="grid gap-3 px-5 pt-5 md:px-6">
            {configQuery.isPending && (
              <p role="status" className="text-muted-foreground">
                Carregando disponibilidade…
              </p>
            )}

            <ErrorBanner
              error={configQuery.isError ? configQuery.error.message : saveError}
              onRetry={configQuery.isError ? () => void configQuery.refetch() : undefined}
            />
          </div>
        )}

        <TabsContent value="weekly">
          {saved && (
            <WeeklySchedule
              weekly={saved.weekly}
              saving={saving}
              onSave={saveWeekly}
              onDirtyChange={setWeeklyDirty}
            />
          )}
        </TabsContent>

        <TabsContent value="blocks">
          {saved && (
            <BlocksList
              professional={professional}
              blocks={saved.blocks}
              saving={saving}
              error={saveError}
              onSave={saveBlocks}
            />
          )}
        </TabsContent>
      </Tabs>

      {close && (
        <Button className="sr-only" type="button" disabled={saving || weeklyDirty} onClick={close}>
          Fechar configuração
        </Button>
      )}
    </section>
  );
}
