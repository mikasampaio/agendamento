'use client';

import { CalendarX2, ChevronRight, Search, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Pagination } from '../../../../components/pagination';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { customerName, localClock } from '../../../../lib/agenda';
import type { DailyAgenda } from '../../../../lib/appointments';
import { StatusBadge } from '../../../_components/panel-ui';

export function AgendaList({
  agenda,
  locked,
  page,
  onPage,
  onOpenDetail,
  filtered,
}: {
  agenda: DailyAgenda;
  locked: boolean;
  page: number;
  onPage: (page: number) => void;
  onOpenDetail: (id: string) => void;
  /** Há filtro de profissional/status ativo (muda o texto do estado vazio). */
  filtered: boolean;
}) {
  const [search, setSearch] = useState('');

  const term = search.trim().toLocaleLowerCase('pt-BR');
  const visible = agenda.appointments.filter((item) =>
    customerName(item).toLocaleLowerCase('pt-BR').includes(term),
  );

  return (
    <div className="overflow-hidden rounded-xl border bg-white shadow-xs">
      <div className="flex flex-col gap-3 border-b px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
        <div className="relative md:w-80">
          <Search
            className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Buscar cliente nesta página"
            placeholder="Buscar cliente nesta página"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="min-h-11! bg-white! pl-11! text-base!"
          />
        </div>
        <p className="text-sm text-muted-foreground">{agenda.total} agendamento(s) no dia</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-left">
          <caption className="sr-only">
            Agendamentos de {agenda.date}, página {agenda.page}
          </caption>
          <thead className="bg-[#faf8f3] text-sm text-muted-foreground">
            <tr>
              {['Horário', 'Cliente', 'Serviço', 'Profissional', 'Status'].map((title) => (
                <th key={title} scope="col" className="px-5 py-3 font-semibold first:md:pl-6">
                  {title}
                </th>
              ))}
              <th scope="col" className="w-16 px-5 py-3">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {visible.map((item) => (
              <tr key={item.id} className="transition-colors hover:bg-[#faf8f3]">
                <td className="px-5 py-4 tabular-nums md:pl-6">
                  <p className="font-semibold">
                    {item.localTime}–{localClock(item.endAt, agenda.timezone)}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {item.service.durationMinutes} min
                  </p>
                </td>
                <td className="px-5 py-4 font-semibold">{customerName(item)}</td>
                <td className="px-5 py-4">
                  <p>{item.service.name}</p>
                  {item.catalogWarnings.length > 0 && (
                    <p className="flex items-center gap-1 text-sm text-[#b54708]">
                      <TriangleAlert className="size-3.5" aria-hidden="true" />
                      Cadastro desativado
                    </p>
                  )}
                </td>
                <td className="px-5 py-4">{item.professional.name}</td>
                <td className="px-5 py-4">
                  <StatusBadge status={item.status} />
                </td>
                <td className="px-5 py-4 text-right">
                  <Button
                    type="button"
                    variant="ghost"
                    className="size-10! min-h-0! rounded-full! border-0! bg-transparent! p-0! text-muted-foreground! hover:bg-muted! hover:text-foreground!"
                    disabled={locked}
                    aria-label={`Ver detalhes de ${customerName(item)} às ${item.localTime}`}
                    onClick={() => onOpenDetail(item.id)}
                  >
                    <ChevronRight className="size-5" aria-hidden="true" />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {visible.length === 0 && (
        <div className="grid place-items-center gap-2 border-t px-6 py-12 text-center">
          <CalendarX2 className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="font-semibold">
            {search
              ? 'Nenhum cliente encontrado nesta página'
              : filtered
                ? 'Nenhum agendamento para os filtros'
                : 'Nenhum agendamento para este dia'}
          </p>
        </div>
      )}

      <Pagination
        className="border-t px-5 py-3 md:px-6"
        page={page}
        pageSize={agenda.pageSize}
        total={agenda.total}
        disabled={locked}
        label="agendamentos"
        onPage={onPage}
      />
    </div>
  );
}
