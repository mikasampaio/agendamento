'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Globe, Lock, Users } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { SelectField } from '../../../../components/form/form-field';
import { Button } from '../../../../components/ui/button';
import { isSessionError } from '../../../../lib/api';
import type { Establishment, Professional } from '../../../../lib/catalog';
import { useAvailabilityConfig } from '../../../../lib/hooks/use-availability-config';
import { useCatalog } from '../../../../lib/hooks/use-catalog';
import { useUpdateTimezone } from '../../../../lib/hooks/use-catalog-mutations';
import { WEEK_ORDER } from '../../../../lib/schedule';
import { timezoneOptions } from '../../../../lib/timezones';
import { cn } from '../../../../lib/utils';
import { ErrorBanner } from '../../../_components/feedback';
import { Avatar, PageHeader } from '../../../_components/panel-ui';
import { AvailabilityEditor } from '../../_components/catalog/availability-editor';
import { useSession } from '../../_components/user-context';

export function Availability() {
  const catalog = useCatalog();

  return (
    <div className="min-h-[calc(100dvh-48px)] bg-muted text-base leading-6">
      <PageHeader
        title="Expedientes e bloqueios"
        subtitle="Defina quando cada profissional atende e os períodos indisponíveis."
      />
      <div className="panel-content grid gap-4">
        {catalog.isPending && (
          <p role="status" className="text-muted-foreground">
            Carregando profissionais…
          </p>
        )}

        {catalog.isError && (
          <ErrorBanner
            error={catalog.error.message || 'Não foi possível carregar os profissionais.'}
            onRetry={() => void catalog.refetch()}
          />
        )}

        {catalog.data && (
          <>
            <ProfessionalsAvailability
              professionals={catalog.data.professionals.filter(
                (professional) => professional.active,
              )}
            />
            <TimezoneCard establishment={catalog.data.establishment} />
          </>
        )}
      </div>
    </div>
  );
}

const timezoneSchema = z.object({ timezone: z.string().min(1, 'Selecione o fuso horário.') });

type TimezoneValues = z.infer<typeof timezoneSchema>;

function TimezoneCard({ establishment }: { establishment: Establishment }) {
  const { onSessionExpired } = useSession();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<TimezoneValues>({
    resolver: zodResolver(timezoneSchema),
    defaultValues: { timezone: establishment.timezone },
  });

  const saveMutation = useUpdateTimezone();

  function save(values: TimezoneValues) {
    return saveMutation.mutateAsync(values, {
      onSuccess: (updated) => {
        reset({ timezone: updated.timezone });
        toast.success('Fuso horário salvo.');
      },
      onError: (cause) => {
        if (isSessionError(cause)) onSessionExpired();
      },
    });
  }

  const saving = saveMutation.isPending;
  const saveError =
    saveMutation.isError && !isSessionError(saveMutation.error)
      ? saveMutation.error.message || 'Não foi possível salvar o fuso horário.'
      : '';

  return (
    <form
      noValidate
      className="grid gap-5 rounded-xl border bg-white p-5 shadow-xs md:p-6"
      aria-labelledby="timezone-title"
      onSubmit={(event) => void handleSubmit(save)(event).catch(() => undefined)}
    >
      <div className="flex gap-4">
        <span
          className="grid size-11 flex-none place-items-center rounded-full bg-muted"
          aria-hidden="true"
        >
          <Globe className="size-5 text-muted-foreground" />
        </span>
        <div>
          <h2 id="timezone-title" className="text-lg leading-7 font-semibold">
            Fuso horário da barbearia
          </h2>
          <p className="text-sm text-muted-foreground">
            Expedientes, bloqueios e a agenda são interpretados neste fuso. Ao alterá-lo, os
            horários configurados passam a valer no novo fuso.
          </p>
        </div>
      </div>

      {saveError && (
        <p className="error-notice" role="alert">
          {saveError}
        </p>
      )}

      <fieldset
        disabled={saving}
        className="flex min-w-0 flex-col gap-3 md:flex-row md:items-start"
      >
        <SelectField
          className="md:max-w-xl md:flex-1"
          label="Fuso horário"
          required
          options={timezoneOptions(establishment.timezone)}
          error={errors.timezone?.message}
          {...register('timezone')}
        />

        <div className="flex gap-3 md:mt-8">
          {isDirty && (
            <Button
              type="button"
              variant="outline"
              className="min-h-12! flex-1 rounded-full! text-base! md:flex-none"
              onClick={() => reset()}
            >
              Descartar
            </Button>
          )}
          <Button
            type="submit"
            className="primary-action min-h-12! flex-1 rounded-full! text-base! md:flex-none"
            disabled={saving || !isDirty}
          >
            {saving ? 'Salvando…' : 'Salvar fuso'}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

const SHORT_WEEKDAY = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

function ProfessionalsAvailability({ professionals }: { professionals: Professional[] }) {
  const { onSessionExpired } = useSession();

  const [selectedId, setSelectedId] = useState(() => professionals[0]?.id);
  const [locked, setLocked] = useState(false);
  const [view, setView] = useState<'single' | 'all'>('single');

  const selected = professionals.find((professional) => professional.id === selectedId);

  if (!professionals.length) {
    return (
      <div className="grid place-items-center gap-2 rounded-xl border bg-white px-6 py-12 text-center shadow-xs">
        <Users className="size-6 text-muted-foreground" aria-hidden="true" />
        <h2 className="font-semibold">Nenhum profissional ativo</h2>
        <p className="text-sm text-muted-foreground">
          Cadastre ou reative um profissional em Profissionais para configurar expedientes e
          bloqueios.
        </p>
      </div>
    );
  }

  const toggle = (
    <div
      role="tablist"
      aria-label="Modo de visualização"
      className="flex gap-1 self-start rounded-full border bg-white p-1 shadow-xs"
    >
      {(
        [
          ['single', 'Por profissional'],
          ['all', 'Todos os expedientes'],
        ] as const
      ).map(([value, label]) => (
        <Button
          key={value}
          type="button"
          role="tab"
          aria-selected={view === value}
          variant="ghost"
          className={cn(
            'min-h-10! rounded-full! border-0! px-4! text-base! text-muted-foreground! hover:bg-muted!',
            view === value && 'bg-accent! text-foreground!',
          )}
          onClick={() => setView(value)}
        >
          {label}
        </Button>
      ))}
    </div>
  );

  if (view === 'all')
    return (
      <div className="grid gap-4">
        {toggle}
        <ScheduleOverview
          professionals={professionals}
          onEdit={(id) => {
            setSelectedId(id);
            setView('single');
          }}
        />
      </div>
    );

  return (
    <div className="grid items-start gap-4">
      {toggle}
      <div className="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
        <nav
          aria-label="Profissionais"
          className="min-w-0 rounded-xl border bg-white p-2 shadow-xs lg:sticky lg:top-4"
        >
          <p className="px-3 pt-2 pb-2 text-sm font-semibold text-muted-foreground">
            Profissionais
          </p>

          <ul className="flex gap-2 overflow-x-auto pb-1 lg:grid lg:overflow-visible lg:pb-0">
            {professionals.map((professional) => {
              const current = professional.id === selectedId;

              return (
                <li key={professional.id} className="flex-none lg:flex-auto">
                  <button
                    type="button"
                    aria-current={current || undefined}
                    disabled={locked && !current}
                    onClick={() => setSelectedId(professional.id)}
                    className={cn(
                      'flex w-full min-w-52 items-center gap-3 rounded-lg! border! border-transparent! bg-transparent! px-3! py-2.5! text-left min-h-0! hover:bg-muted! lg:min-w-0',
                      current && 'border-primary/30! bg-accent! hover:bg-accent!',
                    )}
                  >
                    <Avatar name={professional.name} className="size-10! text-sm!" />
                    <span className="min-w-0 truncate text-base font-semibold">
                      {professional.name}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {locked && (
            <p className="flex items-start gap-2 px-3 pt-3 pb-2 text-sm text-muted-foreground">
              <Lock className="mt-0.5 size-4 flex-none" aria-hidden="true" />
              Salve ou descarte as alterações para trocar de profissional.
            </p>
          )}
        </nav>

        {selected && (
          <AvailabilityEditor
            key={selected.id}
            professional={selected}
            onLocked={setLocked}
            onSessionExpired={onSessionExpired}
          />
        )}
      </div>
    </div>
  );
}

function ScheduleOverview({
  professionals,
  onEdit,
}: {
  professionals: Professional[];
  onEdit: (id: string) => void;
}) {
  return (
    <div className="overflow-hidden rounded-xl border bg-white shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-left text-sm">
          <caption className="sr-only">Expediente semanal de todos os profissionais</caption>
          <thead className="bg-[#faf8f3] text-muted-foreground">
            <tr>
              <th scope="col" className="px-5 py-3 font-semibold">
                Profissional
              </th>
              {WEEK_ORDER.map((weekday) => (
                <th key={weekday} scope="col" className="px-3 py-3 text-center font-semibold">
                  {SHORT_WEEKDAY[weekday]}
                </th>
              ))}
              <th scope="col" className="w-20 px-5 py-3">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y border-t">
            {professionals.map((professional) => (
              <OverviewRow key={professional.id} professional={professional} onEdit={onEdit} />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function OverviewRow({
  professional,
  onEdit,
}: {
  professional: Professional;
  onEdit: (id: string) => void;
}) {
  const config = useAvailabilityConfig(professional.id);

  return (
    <tr className="align-top hover:bg-[#faf8f3]">
      <td className="px-5 py-4">
        <div className="flex items-center gap-3">
          <Avatar name={professional.name} className="size-9! text-sm!" />
          <span className="font-semibold">{professional.name}</span>
        </div>
      </td>

      {WEEK_ORDER.map((weekday) => {
        const intervals =
          config.data?.weekly.find((day) => day.weekday === weekday)?.intervals ?? [];

        return (
          <td key={weekday} className="px-3 py-4 text-center tabular-nums">
            {config.isPending ? (
              <span className="text-muted-foreground">…</span>
            ) : intervals.length ? (
              <div className="grid gap-0.5">
                {intervals.map((interval) => (
                  <span key={`${interval.start}-${interval.end}`}>
                    {interval.start}–{interval.end}
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-muted-foreground">—</span>
            )}
          </td>
        );
      })}

      <td className="px-5 py-4 text-right">
        <Button
          type="button"
          variant="outline"
          className="min-h-9! rounded-full! text-sm!"
          onClick={() => onEdit(professional.id)}
        >
          Editar
        </Button>
      </td>
    </tr>
  );
}
