'use client';

import { TriangleAlert } from 'lucide-react';
import { Pagination } from '../../../../components/pagination';
import { Button } from '../../../../components/ui/button';
import { customerName, shortDate, WARNING_NAMES } from '../../../../lib/agenda';
import type { ManagementAppointmentSummary, Page } from '../../../../lib/appointments';

/**
 * Reservas futuras com serviço ou profissional desativado. A desativação preserva a reserva;
 * o gestor decide: cancelar com motivo, reativar o cadastro para reagendar ou encerrar após o início.
 */
export function AttentionList({
  attention,
  page,
  onPage,
  locked,
  onOpenDetail,
}: {
  attention: Page<{ appointments: ManagementAppointmentSummary[] }> | null;
  page: number;
  onPage: (page: number) => void;
  locked: boolean;
  onOpenDetail: (id: string) => void;
}) {
  if (!attention?.total) return null;

  return (
    <section
      aria-labelledby="attention-title"
      className="overflow-hidden rounded-xl border border-[#fedf89] bg-white shadow-xs"
    >
      <div className="flex gap-3 bg-[#fffaeb] px-5 py-4 md:px-6">
        <TriangleAlert className="mt-0.5 size-5 flex-none text-[#b54708]" aria-hidden="true" />
        <div>
          <h2 id="attention-title" className="font-semibold">
            {attention.total} reserva(s) futura(s) exigem atenção
          </h2>
          <p className="text-sm text-muted-foreground">
            O serviço ou o profissional foi desativado, mas a reserva continua valendo. Cancele com
            motivo, reative o cadastro para reagendar ou encerre após o início.
          </p>
        </div>
      </div>

      <ul className="divide-y border-t border-[#fedf89]">
        {attention.appointments.map((item) => (
          <li
            key={item.id}
            className="flex flex-wrap items-center gap-x-6 gap-y-1 px-5 py-3 md:px-6"
          >
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {shortDate(item.localDate)} às {item.localTime} · {customerName(item)}
              </p>
              <p className="text-sm text-muted-foreground">
                {item.service.name} com {item.professional.name} ·{' '}
                <span className="text-[#b54708]">
                  {item.catalogWarnings.map((warning) => WARNING_NAMES[warning]).join(', ')}
                </span>
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="min-h-10! rounded-full! bg-white! px-4!"
              disabled={locked}
              onClick={() => onOpenDetail(item.id)}
            >
              Revisar
            </Button>
          </li>
        ))}
      </ul>

      <Pagination
        className="border-t border-[#fedf89] px-5 py-3 md:px-6"
        page={page}
        pageSize={attention.pageSize}
        total={attention.total}
        disabled={locked}
        label="avisos"
        onPage={onPage}
      />
    </section>
  );
}
