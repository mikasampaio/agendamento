'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Button } from '../../../../components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '../../../../components/ui/tabs';
import { ApiError, isSessionError } from '../../../../lib/api';
import {
  type AvailabilityConfiguration,
  availabilityRequest,
  type Professional,
  type TimeInterval,
} from '../../../../lib/catalog';
import { useAvailabilityConfig } from '../../../../lib/hooks/use-availability-config';
import { keys } from '../../../../lib/query-keys';
import { ErrorBanner } from '../../../_components/feedback';
import { BlocksList } from './blocks-list';
import { WeeklySchedule } from './weekly-schedule';

const days = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
let nextKey = 0;
const uiKey = () => `availability-${nextKey++}`;
type EditorConfiguration = {
  weekly: { weekday: number; intervals: (TimeInterval & { key: string })[] }[];
  blocks: (AvailabilityConfiguration['blocks'][number] & { key: string })[];
};
const editable = (configuration: AvailabilityConfiguration): EditorConfiguration => ({
  weekly: configuration.weekly.map((day) => ({
    ...day,
    intervals: day.intervals.map((interval) => ({ ...interval, key: uiKey() })),
  })),
  blocks: configuration.blocks.map((block) => ({ ...block, key: uiKey() })),
});
const empty = (): EditorConfiguration => ({
  weekly: days.map((_, weekday) => ({ weekday, intervals: [] })),
  blocks: [],
});

export function AvailabilityEditor({
  professional,
  close,
  onLocked,
  onSessionExpired,
}: {
  professional: Professional;
  onLocked: (locked: boolean) => void;
  close: () => void;
  onSessionExpired: () => void;
}) {
  const queryClient = useQueryClient();
  const configQuery = useAvailabilityConfig(professional.id);

  const loading = configQuery.isPending;
  const loaded = configQuery.isSuccess;

  const [tab, setTab] = useState<'weekly' | 'blocks'>('weekly');
  const [saved, setSaved] = useState<EditorConfiguration | null>(null);
  const [configuration, setConfiguration] = useState<EditorConfiguration>(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const dirty = saved !== null && JSON.stringify(configuration) !== JSON.stringify(saved);

  useEffect(() => {
    onLocked(busy || dirty);
    return () => onLocked(false);
  }, [busy, dirty, onLocked]);

  useEffect(() => {
    if (!configQuery.data) return;

    const initial = editable(configQuery.data);
    setConfiguration(initial);
    setSaved(initial);
  }, [configQuery.data]);

  useEffect(() => {
    if (configQuery.error && isSessionError(configQuery.error)) onSessionExpired();
  }, [configQuery.error, onSessionExpired]);

  function updateDay(weekday: number, intervals: (TimeInterval & { key: string })[]) {
    setConfiguration((current) => ({
      ...current,
      weekly: current.weekly.map((day) => (day.weekday === weekday ? { ...day, intervals } : day)),
    }));
  }

  async function save(next = configuration) {
    if (busy || !configQuery.isSuccess) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const body: AvailabilityConfiguration = {
        weekly: next.weekly.map((day) => ({
          weekday: day.weekday,
          intervals: day.intervals.map(({ start, end }) => ({ start, end })),
        })),
        blocks: next.blocks.map(({ date, start, end, reason }) => ({
          date,
          start,
          end,
          reason,
        })),
      };
      const result = await availabilityRequest<AvailabilityConfiguration>(
        professional.id,
        body,
        'PUT',
      );

      queryClient.setQueryData(keys.availability(professional.id), result);

      const updated = editable(result);
      setConfiguration(updated);
      setSaved(updated);
      setMessage('Expediente e bloqueios salvos.');
    } catch (cause) {
      if (isSessionError(cause)) {
        onSessionExpired();
      } else if (cause instanceof ApiError && cause.status === 409) {
        const details = cause.details as { conflicts?: unknown[] } | undefined;
        setError(`${cause.message} ${details?.conflicts?.length ?? 0} conflito(s) encontrado(s).`);
      } else {
        setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label={`Disponibilidade de ${professional.name}`} className="schedule-editor">
      <Tabs className="gap-0" value={tab} onValueChange={(value) => setTab(value as typeof tab)}>
        <TabsList className="schedule-tabs" variant="line">
          <TabsTrigger type="button" value="weekly" disabled={busy}>
            Expediente semanal
          </TabsTrigger>
          <TabsTrigger type="button" value="blocks" disabled={busy || dirty}>
            Bloqueios ({configuration.blocks.length})
          </TabsTrigger>
        </TabsList>
        {loading && <p role="status">Carregando disponibilidade…</p>}
        <ErrorBanner
          error={configQuery.isError ? (configQuery.error?.message ?? error) : error}
          onRetry={configQuery.isError ? () => void configQuery.refetch() : undefined}
        />
        {message && (
          <p className="success-notice" role="status">
            {message}
          </p>
        )}
        {loaded && tab === 'weekly' && (
          <WeeklySchedule
            configuration={configuration}
            onUpdateDay={updateDay}
            dirty={dirty}
            saved={saved}
            busy={busy}
            onSave={() => void save()}
            onDiscard={() => { if (saved) setConfiguration(saved); }}
          />
        )}
        {loaded && tab === 'blocks' && (
          <BlocksList
            professional={professional}
            configuration={configuration}
            busy={busy}
            error={error}
            onError={setError}
            onSave={(next) => void save(next)}
          />
        )}
        <Button className="sr-only" type="button" disabled={busy || dirty} onClick={close}>
          Fechar configuração
        </Button>
      </Tabs>
    </section>
  );
}
