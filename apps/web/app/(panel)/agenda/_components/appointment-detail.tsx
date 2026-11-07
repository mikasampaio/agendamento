'use client';

import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { Textarea } from '../../../../components/ui/textarea';
import type { AppointmentStatus, ManagementAppointment, Slots } from '../../../../lib/appointments';
import { money } from '../../../../lib/catalog';
import { Drawer } from '../../../_components/drawer';
import { ErrorBanner } from '../../../_components/feedback';
import { Icon, StatusBadge } from '../../../_components/panel-ui';

export type ActionForm =
  | null
  | { kind: 'cancel'; reason: string }
  | { kind: 'reschedule'; reason: string; newDate: string; selected: string }
  | { kind: 'finish'; outcome: 'COMPLETED' | 'NO_SHOW'; reason: string };

const statusNames: Record<AppointmentStatus, string> = {
  CONFIRMED: 'Confirmado',
  CANCELLED: 'Cancelado',
  COMPLETED: 'Concluído',
  NO_SHOW: 'Não compareceu',
};

const warningNames = {
  SERVICE_INACTIVE: 'Serviço desativado',
  PROFESSIONAL_INACTIVE: 'Profissional desativado',
};

export function AppointmentDetail({
  detail,
  detailPending,
  onRefreshDetail,
  slots,
  actionForm,
  onActionForm,
  locked,
  busy,
  notice,
  error,
  uncertain,
  onClose,
  onRecover,
  onChange,
  onFindSlots,
}: {
  detail: ManagementAppointment | null;
  detailPending: boolean;
  onRefreshDetail: () => void;
  slots: Slots | null;
  actionForm: ActionForm;
  onActionForm: (form: ActionForm) => void;
  locked: boolean;
  busy: boolean;
  notice: string;
  error: string;
  uncertain: boolean;
  onClose: () => void;
  onRecover: () => void;
  onChange: () => void;
  onFindSlots: () => void;
}) {
  const formatTime = (value: string) =>
    new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: detail?.timezone,
    }).format(new Date(value));

  return (
    <Drawer
      title="Detalhes do agendamento"
      locked={locked}
      onClose={onClose}
    >
      <ErrorBanner error={error} />
      {notice && <p role="status">{notice}</p>}
      {uncertain && (
        <div role="alert">
          Resultado incerto. Mantenha esta página aberta.
          <Button type="button" disabled={busy} onClick={onRecover}>
            Recuperar alteração incerta
          </Button>
        </div>
      )}
      {detailPending && <p role="status">Carregando detalhes…</p>}
      {detail && (
        <article className="appointment-detail">
          <StatusBadge status={detail.status} />
          <dl className="booking-information">
            <div>
              <dt>Cliente</dt>
              <dd>
                {detail.client?.name ?? detail.walkInContact?.name ?? 'Balcão'}
                <small>
                  {detail.client?.phone ??
                    detail.walkInContact?.phone ??
                    'Contato não registrado'}
                </small>
                {detail.client && <small>{detail.client.email}</small>}
                {!detail.client && <small>Cliente de balcão · sem conta vinculada</small>}
              </dd>
            </div>
            <div>
              <dt>Serviço</dt>
              <dd>
                {detail.service.name}
                <small>{detail.service.durationMinutes} minutos</small>
              </dd>
            </div>
            <div>
              <dt>Valor</dt>
              <dd>{money(detail.service.priceCents)}</dd>
            </div>
            <div>
              <dt>Profissional</dt>
              <dd>{detail.professional.name}</dd>
            </div>
            <div>
              <dt>Data e horário</dt>
              <dd>
                {detail.localDate}
                <small>
                  {detail.localTime} –{' '}
                  {new Intl.DateTimeFormat('pt-BR', {
                    timeZone: detail.timezone,
                    hour: '2-digit',
                    minute: '2-digit',
                  }).format(new Date(detail.endAt))}
                </small>
                <small>{detail.timezone}</small>
              </dd>
            </div>
          </dl>
          {detail.catalogWarnings.length > 0 && (
            <p role="alert">
              {detail.catalogWarnings.map((warning) => warningNames[warning]).join(', ')}. Esta
              reserva e seu horário estão preservados.
            </p>
          )}
          <Button type="button" disabled={locked} onClick={onRefreshDetail}>
            Atualizar detalhes e histórico
          </Button>
          <details className="booking-history">
            <summary>Histórico do agendamento</summary>
            <ul>
              {detail.events.map((event) => (
                <li key={event.id}>
                  {event.type} em {formatTime(event.createdAt)} · Responsável:{' '}
                  {event.actorUser.name} ({event.actorUser.role}) · {event.actorUserId}
                  {event.previousStatus && event.newStatus && (
                    <p>
                      {statusNames[event.previousStatus]} → {statusNames[event.newStatus]}
                    </p>
                  )}
                  {event.reason && <p>Motivo: {event.reason}</p>}
                  {event.previousStartAt && event.previousEndAt && (
                    <p>
                      Anterior: {formatTime(event.previousStartAt)} até{' '}
                      {formatTime(event.previousEndAt)}
                    </p>
                  )}
                  {event.newStartAt && event.newEndAt && (
                    <p>
                      Novo: {formatTime(event.newStartAt)} até {formatTime(event.newEndAt)}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </details>
          {detail.status === 'CONFIRMED' ? (
            <>
              <p>
                Cancelamento e reagendamento antes do início; conclusão e não comparecimento a
                partir do início.
              </p>
              <Button
                type="button"
                disabled={locked || !detail.allowedActions.cancel}
                onClick={() => onActionForm({ kind: 'cancel', reason: '' })}
              >
                Cancelar agendamento
              </Button>
              <Button
                type="button"
                disabled={locked || !detail.allowedActions.reschedule}
                onClick={() =>
                  onActionForm({ kind: 'reschedule', reason: '', newDate: '', selected: '' })
                }
              >
                Reagendar
              </Button>
              <Button
                type="button"
                disabled={locked || !detail.allowedActions.finish}
                onClick={() => onActionForm({ kind: 'finish', outcome: 'COMPLETED', reason: '' })}
              >
                Marcar como concluído
              </Button>
              <Button
                type="button"
                disabled={locked || !detail.allowedActions.finish}
                onClick={() => onActionForm({ kind: 'finish', outcome: 'NO_SHOW', reason: '' })}
              >
                Marcar não comparecimento
              </Button>
            </>
          ) : (
            <p>Estado final: alterações comuns e novas transições estão bloqueadas.</p>
          )}
          {actionForm && detail.status === 'CONFIRMED' && (
            <fieldset disabled={locked}>
              <legend>
                {actionForm.kind === 'finish'
                  ? `Confirmar: ${statusNames[actionForm.outcome]}`
                  : actionForm.kind === 'cancel'
                    ? 'Confirmar cancelamento'
                    : 'Revisar novo horário'}
              </legend>
              <label>
                {actionForm.kind === 'finish' ? 'Observação (opcional)' : 'Motivo obrigatório'}
                <Textarea
                  value={actionForm.reason}
                  maxLength={500}
                  required={actionForm.kind !== 'finish'}
                  onChange={(event) =>
                    onActionForm({ ...actionForm, reason: event.target.value })
                  }
                />
              </label>
              {actionForm.kind === 'reschedule' && (
                <>
                  <label>
                    Nova data ({detail.timezone})
                    <Input
                      type="date"
                      value={actionForm.newDate}
                      onChange={(event) =>
                        onActionForm({ ...actionForm, newDate: event.target.value, selected: '' })
                      }
                    />
                  </label>
                  <Button
                    type="button"
                    disabled={!actionForm.newDate}
                    onClick={onFindSlots}
                  >
                    Buscar horários
                  </Button>
                  {slots && !slots.slots.length && (
                    <p>Nenhum horário disponível nesta data.</p>
                  )}
                  {slots && (
                    <label>
                      Novo horário
                      <select
                        value={actionForm.selected}
                        onChange={(event) =>
                          onActionForm({ ...actionForm, selected: event.target.value })
                        }
                      >
                        <option value="">Selecione</option>
                        {slots.slots.map((slot) => (
                          <option key={slot.startAt} value={slot.startAt}>
                            {slot.localTime}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {actionForm.selected && (
                    <p>
                      De {detail.localDate} às {detail.localTime} para {slots?.date} às{' '}
                      {slots?.slots.find((slot) => slot.startAt === actionForm.selected)
                        ?.localTime}
                      . Duração e valor preservados: {detail.service.durationMinutes} min,{' '}
                      {money(detail.service.priceCents)}.
                    </p>
                  )}
                </>
              )}
              <Button
                type="button"
                disabled={
                  (actionForm.kind !== 'finish' && !actionForm.reason.trim()) ||
                  (actionForm.kind === 'reschedule' && !actionForm.selected)
                }
                onClick={onChange}
              >
                Confirmar ação
              </Button>
              <Button type="button" onClick={() => onActionForm(null)}>
                Voltar sem alterar
              </Button>
            </fieldset>
          )}
          {busy && <p role="status">Processando alteração…</p>}
          <Button
            type="button"
            disabled={locked}
            onClick={onClose}
          >
            Fechar detalhes
          </Button>
        </article>
      )}
    </Drawer>
  );
}
