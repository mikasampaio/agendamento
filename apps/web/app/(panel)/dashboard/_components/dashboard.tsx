'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { customerName, localClock, longDate } from '../../../../lib/agenda';
import { formatCents } from '../../../../lib/currency';
import { useAgenda } from '../../../../lib/hooks/use-agenda';
import { useCatalog } from '../../../../lib/hooks/use-catalog';
import { useOverview } from '../../../../lib/hooks/use-overview';
import { usePolicy } from '../../../../lib/hooks/use-policy';
import { ErrorBanner } from '../../../_components/feedback';
import { Icon, PageHeader, StatusBadge } from '../../../_components/panel-ui';

function StatCard({
  icon,
  label,
  value,
  hint,
}: {
  icon: string;
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-xl border bg-white p-4 shadow-xs">
      <span className="grid size-11 flex-none place-items-center rounded-full bg-muted">
        <Icon name={icon} />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-semibold leading-tight">{value}</p>
        {hint && <p className="field-help">{hint}</p>}
      </div>
    </div>
  );
}

export function Dashboard() {
  const policy = usePolicy();
  const today = policy.data?.today ?? '';

  const catalog = useCatalog();
  const overview = useOverview();
  const agenda = useAgenda({ date: today, page: 1, professionalId: '', status: '' });

  const timezone = agenda.data?.timezone ?? policy.data?.timezone ?? 'UTC';
  const preview = agenda.data?.appointments.slice(0, 6) ?? [];

  const dash = (count: number | undefined) => (count === undefined ? '—' : count);

  return (
    <div className="min-h-[calc(100dvh-48px)] bg-muted text-base leading-6">
      <PageHeader title="Visão geral" subtitle={today ? longDate(today) : 'Carregando…'} />

      <div className="panel-content grid gap-4">
        {(catalog.error || agenda.error || overview.error) && (
          <ErrorBanner error="Não foi possível carregar o resumo." />
        )}

        <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard
            icon="person"
            label="Clientes"
            value={dash(overview.data?.clients)}
            hint="Na rede"
          />
          <StatCard icon="services" label="Serviços" value={dash(catalog.data?.services.length)} />
          <StatCard
            icon="professionals"
            label="Profissionais"
            value={dash(catalog.data?.professionals.length)}
          />
          <StatCard icon="agenda" label="Agendados hoje" value={dash(agenda.data?.total)} />
        </section>

        <section className="rounded-xl border bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Agendamentos de hoje</h2>
            <Link href="/agenda" className="text-action text-sm font-semibold">
              Ver agenda
            </Link>
          </div>

          {agenda.isLoading ? (
            <p className="py-8 text-center text-muted-foreground">Carregando…</p>
          ) : preview.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">Nenhum agendamento para hoje.</p>
          ) : (
            <ul className="mt-4 grid gap-2">
              {preview.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border p-3"
                >
                  <span className="font-mono tabular-nums">
                    {localClock(item.startAt, timezone)}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{item.service.name}</span>
                  <span className="min-w-0 truncate text-muted-foreground">
                    {customerName(item)}
                  </span>
                  <span className="truncate text-muted-foreground">{item.professional.name}</span>
                  <StatusBadge status={item.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border bg-white p-5 shadow-xs">
            <h2 className="text-lg font-semibold">Serviços mais procurados</h2>
            {overview.isLoading ? (
              <p className="py-8 text-center text-muted-foreground">Carregando…</p>
            ) : (overview.data?.topServices.length ?? 0) === 0 ? (
              <p className="py-8 text-center text-muted-foreground">Ainda sem reservas.</p>
            ) : (
              <ol className="mt-4 grid gap-2">
                {overview.data?.topServices.map((service, index) => (
                  <li
                    key={service.serviceId}
                    className="flex items-center gap-3 rounded-lg border p-3"
                  >
                    <span className="grid size-7 flex-none place-items-center rounded-full bg-muted text-sm font-semibold">
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{service.name}</span>
                    <span className="text-muted-foreground">{service.count}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          <div className="flex flex-col rounded-xl border bg-white p-5 shadow-xs">
            <h2 className="text-lg font-semibold">Ganho do dia</h2>
            <div className="flex flex-1 flex-col justify-center py-6">
              <p className="text-3xl font-semibold">
                {overview.data ? formatCents(overview.data.revenueTodayCents) : '—'}
              </p>
              <p className="field-help mt-1">Apenas atendimentos concluídos hoje.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
