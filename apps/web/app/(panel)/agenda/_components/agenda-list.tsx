'use client';

import { useState } from 'react';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import type { AppointmentStatus, DailyAgenda } from '../../../../lib/appointments';
import { StatusBadge } from '../../../_components/panel-ui';

const statusNames: Record<AppointmentStatus, string> = {
  CONFIRMED: 'Confirmado',
  CANCELLED: 'Cancelado',
  COMPLETED: 'Concluído',
  NO_SHOW: 'Não compareceu',
};

export function AgendaList({
  agenda,
  hidden,
  locked,
  page,
  onPage,
  onOpenDetail,
  status,
  onStatusChange,
}: {
  agenda: DailyAgenda;
  hidden: boolean;
  locked: boolean;
  page: number;
  onPage: (page: number) => void;
  onOpenDetail: (id: string) => void;
  status: string;
  onStatusChange: (status: string) => void;
}) {
  const [search, setSearch] = useState('');

  const filtered = agenda.appointments.filter((item) =>
    (item.client?.name ?? item.walkInContact?.name ?? 'Balcão')
      .toLocaleLowerCase('pt-BR')
      .includes(search.toLocaleLowerCase('pt-BR')),
  );

  return (
    <>
      <div hidden={hidden} className="agenda-list">
        <div className="table-toolbar">
          <label>
            <span className="sr-only">Buscar cliente nesta página</span>
            <Input
              type="search"
              placeholder="Buscar cliente nesta página"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label>
            <span className="sr-only">Status</span>
            <select
              value={status}
              disabled={locked}
              onChange={(event) => onStatusChange(event.target.value)}
            >
              <option value="">Todos os status</option>
              {Object.entries(statusNames).map(([value, label]) => (
                <option value={value} key={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <small>{agenda.total} agendamento(s)</small>
        </div>
        <table className="panel-table">
          <caption className="sr-only">
            Agendamentos de {agenda.date}, página {agenda.page}
          </caption>
          <thead>
            <tr>
              <th scope="col">Horário</th>
              <th scope="col">Cliente</th>
              <th scope="col">Serviço</th>
              <th scope="col">Profissional</th>
              <th scope="col">Status</th>
              <th scope="col">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((item) => (
              <tr key={item.id}>
                <td data-label="Horário">
                  {item.localTime} –{' '}
                  {new Intl.DateTimeFormat('pt-BR', {
                    timeZone: agenda.timezone,
                    hour: '2-digit',
                    minute: '2-digit',
                  }).format(new Date(item.endAt))}
                  <small>{item.service.durationMinutes} min</small>
                </td>
                <td data-label="Cliente">
                  {item.client?.name ?? item.walkInContact?.name ?? 'Balcão'}
                </td>
                <td data-label="Serviço">
                  {item.service.name}
                  {item.catalogWarnings.length > 0 && (
                    <small>Atenção: cadastro desativado</small>
                  )}
                </td>
                <td data-label="Profissional">{item.professional.name}</td>
                <td data-label="Status">
                  <StatusBadge status={item.status} />
                </td>
                <td>
                  <Button
                    type="button"
                    className="text-action"
                    disabled={locked}
                    onClick={() => onOpenDetail(item.id)}
                  >
                    Ver detalhes
                    <span className="sr-only">
                      {' '}
                      de {item.client?.name ?? item.walkInContact?.name ?? 'balcão'} às{' '}
                      {item.localTime}
                    </span>
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {search && !filtered.length && (
          <p className="table-empty" role="status">
            Nenhum cliente encontrado nesta página.
          </p>
        )}
      </div>
      {agenda.total > agenda.pageSize && (
        <p role="status">
          Página {page}: exibindo {agenda.appointments.length} de {agenda.total} agendamentos. Use
          a paginação para consultar os demais.
        </p>
      )}
      <div className="agenda-pagination" hidden={agenda.total <= agenda.pageSize}>
        <Button
          type="button"
          disabled={locked || page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Agendamentos anteriores
        </Button>
        <Button
          type="button"
          disabled={locked || page * agenda.pageSize >= agenda.total}
          onClick={() => onPage(page + 1)}
        >
          Próximos agendamentos
        </Button>
      </div>
    </>
  );
}
