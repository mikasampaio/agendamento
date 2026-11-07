'use client';

import { Button } from '../../../../components/ui/button';
import type { AppointmentStatus, ManagementAppointmentSummary, Page } from '../../../../lib/appointments';

const warningNames = {
  SERVICE_INACTIVE: 'Serviço desativado',
  PROFESSIONAL_INACTIVE: 'Profissional desativado',
};

export function AttentionList({
  attention,
  attentionPage,
  onAttentionPage,
  status,
  onStatusChange,
  locked,
  loading,
  hasDate,
  onRefresh,
  onOpenDetail,
  statusNames,
}: {
  attention: Page<{ appointments: ManagementAppointmentSummary[] }> | null;
  attentionPage: number;
  onAttentionPage: (page: number) => void;
  status: string;
  onStatusChange: (status: string) => void;
  locked: boolean;
  loading: boolean;
  hasDate: boolean;
  onRefresh: () => void;
  onOpenDetail: (id: string) => void;
  statusNames: Record<AppointmentStatus, string>;
}) {
  return (
    <details className="agenda-options">
      <summary>
        Status, atualização e avisos{attention?.total ? ` (${attention.total})` : ''}
      </summary>
      <label>
        Status
        <select
          disabled={locked}
          value={status}
          onChange={(event) => onStatusChange(event.target.value)}
        >
          <option value="">Todos</option>
          {Object.entries(statusNames).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <Button
        type="button"
        disabled={loading || !hasDate || locked}
        onClick={onRefresh}
      >
        Atualizar agenda e avisos
      </Button>
      {attention && (
        <section aria-labelledby="attention-title">
          <h3 id="attention-title">
            Reservas futuras que exigem atenção ({attention.total})
          </h3>
          <p>
            Desativar serviço ou profissional preserva reservas e horários. Revise o contato e a
            operação: é possível cancelar com motivo antes do início, reativar o cadastro para
            reagendar ou encerrar após o início. Não há troca automática de serviço ou
            profissional.
          </p>
          {!attention.total && (
            <p>Nenhuma reserva futura com serviço ou profissional desativado.</p>
          )}
          <ul>
            {attention.appointments.map((item) => (
              <li key={item.id}>
                {item.localDate} às {item.localTime} · {item.service.name} ·{' '}
                {item.professional.name} ·{' '}
                {item.catalogWarnings.map((warning) => warningNames[warning]).join(', ')}
                <Button
                  type="button"
                  disabled={locked}
                  onClick={() => onOpenDetail(item.id)}
                >
                  Revisar reserva {item.localDate} {item.localTime}
                </Button>
              </li>
            ))}
          </ul>
          <Button
            type="button"
            disabled={locked || attentionPage <= 1}
            onClick={() => onAttentionPage(attentionPage - 1)}
          >
            Avisos anteriores
          </Button>
          <Button
            type="button"
            disabled={locked || attentionPage * attention.pageSize >= attention.total}
            onClick={() => onAttentionPage(attentionPage + 1)}
          >
            Próximos avisos
          </Button>
        </section>
      )}
    </details>
  );
}
