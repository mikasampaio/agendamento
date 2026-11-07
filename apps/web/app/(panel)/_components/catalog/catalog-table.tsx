'use client';

import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { money, type Professional, type Service } from '../../../../lib/catalog';
import { EmptyState } from '../../../_components/feedback';
import { ActiveBadge, Avatar, Icon } from '../../../_components/panel-ui';
import { CatalogActions } from './catalog-actions';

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
  onAvailability,
  onToggle,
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
  onAvailability: (professional: Professional) => void;
  onToggle: (item: Service | Professional) => void;
}) {
  const items = servicesView ? services : professionals;

  const visible = items
    .filter(
      (item) =>
        item.name.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')) &&
        (situation === 'all' || item.active === (situation === 'active')),
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR') * (descending ? -1 : 1));

  return (
    <>
      <div className="catalog-toolbar">
        <label className="search-control">
          <Icon name="search" />
          <span className="sr-only">
            {servicesView ? 'Buscar serviço pelo nome' : 'Buscar profissional pelo nome'}
          </span>
          <Input
            type="search"
            placeholder={
              servicesView ? 'Buscar serviço pelo nome' : 'Buscar profissional pelo nome'
            }
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
          />
        </label>
        <div className="view-switch">
          {[
            ['all', 'Todos', 'list'],
            ['active', 'Ativos', 'success'],
            ['inactive', 'Inativos', 'pause'],
          ].map(([value, label, icon]) => (
            <Button
              type="button"
              key={value}
              aria-pressed={situation === value}
              onClick={() => onSituationChange(value)}
            >
              <Icon name={icon} />
              {label}
            </Button>
          ))}
        </div>
        <small>
          {items.length} {servicesView ? 'serviços' : 'profissionais'} ·{' '}
          {items.filter((item) => item.active).length} ativos ·{' '}
          {items.filter((item) => !item.active).length} inativos
        </small>
      </div>
      <div className="catalog-table-wrap">
        <table
          className={`panel-table catalog-table ${servicesView ? 'services-table' : 'professionals-table'}`}
        >
          <caption className="sr-only">{title}</caption>
          <colgroup>
            {servicesView ? (
              <>
                <col style={{ width: '45.45%' }} />
                <col style={{ width: '12.24%' }} />
                <col style={{ width: '12.24%' }} />
                <col style={{ width: '17.48%' }} />
                <col style={{ width: '12.59%' }} />
              </>
            ) : (
              <>
                <col style={{ width: '36.71%' }} />
                <col style={{ width: '33.22%' }} />
                <col style={{ width: '17.48%' }} />
                <col style={{ width: '12.59%' }} />
              </>
            )}
          </colgroup>
          <thead>
            <tr>
              <th scope="col" aria-sort={descending ? 'descending' : 'ascending'}>
                <Button
                  type="button"
                  className="sort-action"
                  onClick={onToggleSort}
                >
                  {servicesView ? 'Nome' : 'Profissional'}
                  <Icon name="sort" />
                </Button>
              </th>
              {servicesView ? (
                <>
                  <th scope="col">Duração</th>
                  <th scope="col">Valor</th>
                </>
              ) : (
                <th scope="col">Serviços habilitados</th>
              )}
              <th scope="col">Situação</th>
              <th scope="col">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((item) => (
              <tr key={item.id}>
                <td data-label={servicesView ? 'Nome' : 'Profissional'}>
                  <div className="catalog-name">
                    {!servicesView && <Avatar name={item.name} />}
                    <div>
                      <strong>{item.name}</strong>
                      <small>{'description' in item ? item.description : item.bio}</small>
                      {(item.futureReservationCount ?? 0) > 0 && (
                        <small>
                          {item.futureReservationCount} reserva(s) futura(s) preservada(s)
                        </small>
                      )}
                    </div>
                  </div>
                </td>
                {'priceCents' in item ? (
                  <>
                    <td data-label="Duração">{item.durationMinutes} min</td>
                    <td data-label="Valor">{money(item.priceCents)}</td>
                  </>
                ) : (
                  <td data-label="Serviços habilitados">
                    <strong>{item.serviceIds.length} serviços</strong>
                    <small>
                      {services
                        .filter((service) => item.serviceIds.includes(service.id))
                        .map((service) => service.name)
                        .join(', ') || 'Nenhum serviço habilitado'}
                    </small>
                  </td>
                )}
                <td data-label="Situação">
                  <ActiveBadge active={item.active} />
                </td>
                <td className="row-actions">
                  <CatalogActions
                    name={item.name}
                    active={item.active}
                    busy={busy}
                    onEdit={() => onEdit(item)}
                    onAvailability={
                      'priceCents' in item
                        ? undefined
                        : () => onAvailability(item as Professional)
                    }
                    onToggle={() => onToggle(item)}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && (
          <EmptyState
            icon={<Icon name={servicesView ? 'services' : 'professionals'} />}
            title={
              items.length
                ? 'Nenhum resultado encontrado'
                : servicesView
                  ? 'Nenhum serviço cadastrado'
                  : 'Nenhum profissional cadastrado'
            }
            description={
              items.length
                ? 'Tente outro nome ou altere o filtro de situação.'
                : 'Cadastre o primeiro registro para começar.'
            }
          >
            {items.length ? (
              <Button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onSituationChange('all');
                }}
              >
                Limpar filtros
              </Button>
            ) : (
              <Button
                type="button"
                className="primary-action"
                onClick={() => onEdit(null as unknown as Service)}
              >
                {servicesView ? 'Novo serviço' : 'Novo profissional'}
              </Button>
            )}
          </EmptyState>
        )}
      </div>
    </>
  );
}
