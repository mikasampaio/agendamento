'use client';

import { ArrowDownAZ, ArrowUpAZ, ChevronDown, Scissors, Search, Users } from 'lucide-react';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { money, type Professional, type Service } from '../../../../lib/catalog';
import { activePromotion, describePeriod, promotionPrice } from '../../../../lib/promotions';
import { cn } from '../../../../lib/utils';
import { ActiveBadge, Avatar } from '../../../_components/panel-ui';
import { CatalogActions } from './catalog-actions';
import { WorkingDays } from './working-days';

const situations = [
  { value: 'all', label: 'Todas as situações' },
  { value: 'active', label: 'Somente ativos' },
  { value: 'inactive', label: 'Somente inativos' },
];

// `.panel-main input/select/button` (panel.css, fora de camadas) vence utilitários; `!` garante o visual.
const control = 'min-h-12! text-base! leading-6! bg-white!';

export function CatalogTable({
  services,
  professionals,
  servicesView,
  title,
  search,
  onSearchChange,
  situation,
  onSituationChange,
  descending,
  onToggleSort,
  busy,
  onEdit,
  onPromotion,
  onCreate,
  onAvailability,
  onTransfer,
  onToggle,
  today,
}: {
  services: Service[];
  professionals: Professional[];
  servicesView: boolean;
  title: string;
  search: string;
  onSearchChange: (value: string) => void;
  situation: string;
  onSituationChange: (value: string) => void;
  descending: boolean;
  onToggleSort: () => void;
  busy: boolean;
  onEdit: (item: Service | Professional) => void;
  onPromotion: (service: Service) => void;
  onCreate: () => void;
  onAvailability: (professional: Professional) => void;
  onTransfer?: (professional: Professional) => void;
  onToggle: (item: Service | Professional) => void;
  /** Data civil da unidade (API), para saber se a promoção está vigente. */
  today: string;
}) {
  const items: (Service | Professional)[] = servicesView ? services : professionals;
  const noun = servicesView ? 'serviço' : 'profissional';
  const activeCount = items.filter((item) => item.active).length;

  const visible = items
    .filter(
      (item) =>
        item.name.toLocaleLowerCase('pt-BR').includes(search.trim().toLocaleLowerCase('pt-BR')) &&
        (situation === 'all' || item.active === (situation === 'active')),
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') * (descending ? -1 : 1));

  const SortIcon = descending ? ArrowUpAZ : ArrowDownAZ;
  const EmptyIcon = servicesView ? Scissors : Users;
  const filtered = search.trim() !== '' || situation !== 'all';

  return (
    <div className="grid gap-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative md:w-96">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label={`Buscar ${noun} pelo nome`}
            placeholder={`Buscar ${noun} pelo nome`}
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            className={cn(control, 'pl-12!')}
          />
        </div>

        <div className="relative md:w-60">
          <select
            aria-label="Filtrar por situação"
            value={situation}
            onChange={(event) => onSituationChange(event.target.value)}
            className={cn(control, 'w-full cursor-pointer appearance-none rounded-full! pr-11!')}
          >
            {situations.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
        </div>

        <p className="text-sm text-muted-foreground md:ml-auto" aria-live="polite">
          {items.length} {servicesView ? 'serviços' : 'profissionais'} · {activeCount} ativos ·{' '}
          {items.length - activeCount} inativos
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left">
            <caption className="sr-only">{title}</caption>
            <thead className="bg-[#faf8f3] text-sm text-muted-foreground">
              <tr>
                <th
                  scope="col"
                  className="px-5 py-3 font-semibold md:px-6"
                  aria-sort={descending ? 'descending' : 'ascending'}
                >
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={onToggleSort}
                    className="-mx-2 min-h-9! gap-1.5 rounded-full! border-0! bg-transparent! px-2! py-1! text-sm! font-semibold! text-muted-foreground! hover:bg-muted! hover:text-foreground!"
                  >
                    {servicesView ? 'Nome' : 'Profissional'}
                    <SortIcon className="size-4" aria-hidden="true" />
                  </Button>
                </th>
                {servicesView ? (
                  <>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Duração
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Valor
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Promoção
                    </th>
                  </>
                ) : (
                  <>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Dias de trabalho
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Serviços habilitados
                    </th>
                  </>
                )}
                <th scope="col" className="px-5 py-3 font-semibold">
                  Situação
                </th>
                <th scope="col" className="w-16 px-5 py-3">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>

            <tbody className="divide-y border-t">
              {visible.map((item) => {
                const enabled =
                  'serviceIds' in item
                    ? services.filter((service) => item.serviceIds.includes(service.id))
                    : [];

                return (
                  <tr
                    key={item.id}
                    className={cn(
                      'align-middle transition hover:bg-[#faf8f3]',
                      // Linha inativa esmaecida; o hover devolve o foco ao gestor.
                      !item.active && 'bg-muted/30 opacity-60 hover:opacity-100',
                    )}
                  >
                    <td className="max-w-80 px-5 py-4 md:px-6">
                      <div className="flex items-center gap-3">
                        {!servicesView && <Avatar name={item.name} className="size-10! text-sm!" />}
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{item.name}</p>
                          <p className="truncate text-sm text-muted-foreground">
                            {'description' in item ? item.description : item.bio}
                          </p>
                          {(item.futureReservationCount ?? 0) > 0 && (
                            <p className="text-sm text-muted-foreground">
                              {item.futureReservationCount} reserva(s) futura(s)
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {'priceCents' in item ? (
                      <>
                        <td className="px-5 py-4 tabular-nums">{item.durationMinutes} min</td>
                        <td className="px-5 py-4 tabular-nums">{money(item.priceCents)}</td>
                        <td className="px-5 py-4 tabular-nums">
                          <ServicePromotion service={item} today={today} />
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-5 py-4">
                          <WorkingDays professionalId={item.id} />
                        </td>
                        <td className="max-w-64 px-5 py-4">
                          <p className="font-semibold">
                            {enabled.length} {enabled.length === 1 ? 'serviço' : 'serviços'}
                          </p>
                          <p
                            className="truncate text-sm text-muted-foreground"
                            title={enabled.map((service) => service.name).join(', ')}
                          >
                            {enabled.map((service) => service.name).join(', ') ||
                              'Nenhum serviço habilitado'}
                          </p>
                        </td>
                      </>
                    )}

                    <td className="px-5 py-4">
                      <ActiveBadge active={item.active} />
                    </td>

                    <td className="px-5 py-4 text-right">
                      <CatalogActions
                        name={item.name}
                        active={item.active}
                        busy={busy}
                        onEdit={() => onEdit(item)}
                        onPromotion={
                          'priceCents' in item ? () => onPromotion(item as Service) : undefined
                        }
                        onAvailability={
                          'priceCents' in item
                            ? undefined
                            : () => onAvailability(item as Professional)
                        }
                        onTransfer={
                          'priceCents' in item || !onTransfer
                            ? undefined
                            : () => onTransfer(item as Professional)
                        }
                        onToggle={() => onToggle(item)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!visible.length && (
          <div className="grid place-items-center gap-2 border-t px-6 py-12 text-center">
            <EmptyIcon className="size-6 text-muted-foreground" aria-hidden="true" />
            <h2 className="font-semibold">
              {items.length
                ? 'Nenhum resultado encontrado'
                : servicesView
                  ? 'Nenhum serviço cadastrado'
                  : 'Nenhum profissional cadastrado'}
            </h2>
            <p className="text-sm text-muted-foreground">
              {items.length
                ? 'Tente outro nome ou altere o filtro de situação.'
                : 'Cadastre o primeiro registro para começar.'}
            </p>

            {items.length && filtered ? (
              <Button
                type="button"
                variant="outline"
                className="mt-2 rounded-full!"
                onClick={() => {
                  onSearchChange('');
                  onSituationChange('all');
                }}
              >
                Limpar filtros
              </Button>
            ) : (
              !items.length && (
                <Button
                  type="button"
                  className="primary-action mt-2"
                  disabled={busy}
                  onClick={onCreate}
                >
                  {servicesView ? 'Novo serviço' : 'Novo profissional'}
                </Button>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ServicePromotion({ service, today }: { service: Service; today: string }) {
  const active = today ? activePromotion(service.promotions, today) : null;
  const next = service.promotions?.find((promotion) => promotion.startDate > today);

  if (active)
    return (
      <div className="grid">
        <span className="font-semibold text-[#146c43]">
          {money(promotionPrice(service.priceCents, active))}
        </span>
        <span className="text-xs text-muted-foreground">
          até {describePeriod({ ...active, startDate: active.endDate })}
        </span>
      </div>
    );

  if (next && today)
    return (
      <span className="text-xs text-muted-foreground">
        A partir de {describePeriod({ ...next, endDate: next.startDate })}
      </span>
    );

  return <span className="text-muted-foreground">—</span>;
}
