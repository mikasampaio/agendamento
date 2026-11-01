'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api, isSessionError } from '../../../lib/api';
import {
  type AppointmentStatus,
  appointmentRequest,
  type DailyAgenda,
  type ManagementAppointment,
  type ManagementAppointmentSummary,
  type Page,
} from '../../../lib/appointments';
import { CATALOG_CHANGED, catalogRequest, money, type Professional } from '../../../lib/catalog';
import { hasPendingManualCreation, ManualAppointment } from './manual-appointment';

type Slots = { date: string; timezone: string; slots: { startAt: string; localTime: string }[] };
type Action = 'cancel' | 'reschedule' | 'finish';
type Attempt = {
  id: string;
  action: Action;
  body: { reason?: string; startAt?: string; status?: 'COMPLETED' | 'NO_SHOW' };
  key: string;
};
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

const pendingChanges = new Map<string, Attempt>();

export function AgendaManager({
  managerId,
  onSessionExpired,
}: {
  managerId: string;
  onSessionExpired: () => void;
}) {
  const [date, setDate] = useState('');
  const [professionalId, setProfessionalId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [agenda, setAgenda] = useState<DailyAgenda | null>(null);
  const [detail, setDetail] = useState<ManagementAppointment | null>(null);
  const [attention, setAttention] = useState<Page<{
    appointments: ManagementAppointmentSummary[];
  }> | null>(null);
  const [attentionPage, setAttentionPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [reason, setReason] = useState('');
  const [newDate, setNewDate] = useState('');
  const [slots, setSlots] = useState<Slots | null>(null);
  const [selected, setSelected] = useState('');
  const [action, setAction] = useState<Action | null>(null);
  const [outcome, setOutcome] = useState<'COMPLETED' | 'NO_SHOW'>('COMPLETED');
  const [busy, setBusy] = useState(false);
  const [manualOpen, setManualOpen] = useState(hasPendingManualCreation(managerId));
  const [manualLocked, setManualLocked] = useState(false);
  const [notice, setNotice] = useState('');
  const pending = useRef<Attempt | null>(pendingChanges.get(managerId) ?? null);
  const running = useRef(false);
  const requestNumber = useRef(0);
  const [uncertain, setUncertain] = useState(pendingChanges.has(managerId));
  const [error, setError] = useState('');
  const locked = busy || uncertain || manualLocked;

  const fail = useCallback(
    (cause: unknown) => {
      if (isSessionError(cause)) {
        onSessionExpired();

        return;
      }

      setError(cause instanceof Error ? cause.message : 'Não foi possível concluir.');
    },
    [onSessionExpired],
  );

  const load = useCallback(
    async (background = false) => {
      if (!date) return;

      const sequence = ++requestNumber.current;
      if (!background) setLoading(true);
      setError('');

      try {
        const params = new URLSearchParams({ date, page: String(page), pageSize: '20' });
        if (professionalId) params.set('professionalId', professionalId);
        if (status) params.set('status', status);
        const [result, warnings, availableProfessionals] = await Promise.all([
          appointmentRequest<DailyAgenda>(`?${params}`),
          appointmentRequest<Page<{ appointments: ManagementAppointmentSummary[] }>>(
            `/attention?page=${attentionPage}&pageSize=10`,
          ),
          catalogRequest<Professional[]>('professionals'),
        ]);

        if (sequence !== requestNumber.current) return;

        setAgenda(result);
        setAttention(warnings);
        setProfessionals(availableProfessionals);
        setDetail((current) => {
          if (!current || pending.current) return current;
          const updated = result.appointments.find(({ id }) => id === current.id);

          return updated
            ? {
                ...current,
                ...updated,
                client: current.client,
                walkInContact: current.walkInContact,
              }
            : current;
        });
      } catch (cause) {
        if (sequence === requestNumber.current) fail(cause);
      } finally {
        if (sequence === requestNumber.current) setLoading(false);
      }
    },
    [date, page, professionalId, status, attentionPage, fail],
  );

  useEffect(() => {
    let active = true;
    api<{ today: string }>('/availability/policy', undefined, 'GET')
      .then((policy) => {
        if (active) setDate(policy.today);
      })
      .catch(fail);

    return () => {
      active = false;
    };
  }, [fail]);

  useEffect(() => {
    void load();

    return () => {
      requestNumber.current++;
    };
  }, [load]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void load(true);
    };
    const timer = window.setInterval(refresh, 30_000);
    window.addEventListener('focus', refresh);
    window.addEventListener(CATALOG_CHANGED, refresh);

    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      window.removeEventListener(CATALOG_CHANGED, refresh);
    };
  }, [load]);

  async function openDetail(id: string) {
    if (locked || pending.current) return;

    setError('');
    setAction(null);
    setSlots(null);
    setSelected('');
    setReason('');
    setBusy(true);

    try {
      setDetail(await appointmentRequest<ManagementAppointment>(`/${id}`));
    } catch (cause) {
      fail(cause);
    } finally {
      setBusy(false);
    }
  }

  async function change(recover = false) {
    if (running.current || manualLocked) return;

    const attempt: Attempt | null = recover
      ? pending.current
      : detail && action
        ? {
            id: detail.id,
            action,
            body: {
              ...(reason.trim() ? { reason: reason.trim() } : {}),
              ...(action === 'reschedule' ? { startAt: selected } : {}),
              ...(action === 'finish' ? { status: outcome } : {}),
            },
            key: crypto.randomUUID(),
          }
        : null;

    if (
      !attempt ||
      (attempt.action === 'reschedule' && !attempt.body.startAt) ||
      (attempt.action !== 'finish' && !attempt.body.reason)
    )
      return;
    if (pending.current && !recover) return;

    running.current = true;
    pending.current = attempt;
    pendingChanges.set(managerId, attempt);
    setBusy(true);
    setError('');
    setNotice('');

    try {
      const result = await appointmentRequest<ManagementAppointment>(
        `/${attempt.id}/${attempt.action}`,
        attempt.body,
        'POST',
        attempt.key,
      );
      pending.current = null;
      pendingChanges.delete(managerId);
      setUncertain(false);
      setAction(null);
      setDetail(result);
      await load();
      setNotice(
        attempt.action === 'finish'
          ? 'Atendimento encerrado e histórico atualizado.'
          : attempt.action === 'cancel'
            ? 'Agendamento cancelado e horário liberado.'
            : 'Reagendamento confirmado.',
      );
    } catch (cause) {
      if (pending.current) {
        if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) {
          pending.current = null;
          pendingChanges.delete(managerId);
          setUncertain(false);
        } else setUncertain(true);
      }
      fail(cause);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  async function findSlots() {
    if (!detail || locked) return;

    setBusy(true);
    setError('');
    setSelected('');
    setSlots(null);

    try {
      setSlots(
        await appointmentRequest<Slots>(`/${detail.id}/slots?date=${encodeURIComponent(newDate)}`),
      );
    } catch (cause) {
      fail(cause);
    } finally {
      setBusy(false);
    }
  }

  const formatTime = (value: string) =>
    new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: detail?.timezone,
    }).format(new Date(value));
  const resetFilters = () => {
    setPage(1);
    setDetail(null);
    setAction(null);
  };

  return (
    <section aria-labelledby="agenda-title" className="agenda">
      <h2 id="agenda-title">Agenda e operação do dia</h2>
      <p>
        Atualização automática a cada 30 segundos enquanto esta página estiver visível. Horários no
        fuso do estabelecimento.
      </p>
      <button type="button" disabled={locked} onClick={() => setManualOpen(!manualOpen)}>
        {manualOpen ? 'Fechar criação manual' : 'Novo agendamento manual'}
      </button>
      {manualOpen && (
        <ManualAppointment
          managerId={managerId}
          onLocked={setManualLocked}
          onError={fail}
          onCreated={(reservation) => {
            setNotice('Agendamento manual confirmado.');
            setDate(reservation.localDate);
            setProfessionalId('');
            setStatus('');
            setPage(1);
            setDetail(reservation);
            void load();
          }}
        />
      )}
      <fieldset disabled={locked} className="agenda-filters">
        <legend>Filtros da agenda</legend>
        <label>
          Data no fuso do estabelecimento
          <input
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              resetFilters();
            }}
          />
        </label>
        <label>
          Profissional
          <select
            value={professionalId}
            onChange={(event) => {
              setProfessionalId(event.target.value);
              resetFilters();
            }}
          >
            <option value="">Todos</option>
            {professionals.map((professional) => (
              <option key={professional.id} value={professional.id}>
                {professional.name}
                {professional.active ? '' : ' (inativo)'}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              resetFilters();
            }}
          >
            <option value="">Todos</option>
            {Object.entries(statusNames).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" disabled={loading || !date} onClick={() => void load()}>
          Atualizar agenda e avisos
        </button>
      </fieldset>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {uncertain && (
        <>
          <p role="alert">
            Resultado incerto. Mantenha esta página aberta e recupere a tentativa com a mesma chave.
          </p>
          <button type="button" disabled={busy} onClick={() => void change(true)}>
            Recuperar alteração incerta
          </button>
        </>
      )}
      {loading && <p role="status">Carregando agenda e avisos…</p>}
      {attention && (
        <section aria-labelledby="attention-title">
          <h3 id="attention-title">Reservas futuras que exigem atenção ({attention.total})</h3>
          <p>
            Desativar serviço ou profissional preserva reservas e horários. Revise o contato e a
            operação: é possível cancelar com motivo antes do início, reativar o cadastro para
            reagendar ou encerrar após o início. Não há troca automática de serviço ou profissional.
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
                <button type="button" disabled={locked} onClick={() => void openDetail(item.id)}>
                  Revisar reserva {item.localDate} {item.localTime}
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={locked || attentionPage <= 1}
            onClick={() => setAttentionPage(attentionPage - 1)}
          >
            Avisos anteriores
          </button>
          <button
            type="button"
            disabled={locked || attentionPage * attention.pageSize >= attention.total}
            onClick={() => setAttentionPage(attentionPage + 1)}
          >
            Próximos avisos
          </button>
        </section>
      )}
      {agenda && !loading && (
        <>
          <p>
            {agenda.date} · {agenda.timezone} · Página {agenda.page} · {agenda.total} agendamento(s)
          </p>
          {!agenda.appointments.length && <p>Nenhum agendamento para os filtros selecionados.</p>}
          <ul>
            {agenda.appointments.map((item) => (
              <li key={item.id}>
                <strong>{item.localTime}</strong> — {item.service.name} com {item.professional.name}
                <p>
                  {item.client?.name ?? item.walkInContact?.name ?? 'Balcão'} ·{' '}
                  {statusNames[item.status]}
                </p>
                {item.catalogWarnings.length > 0 && (
                  <p role="note">
                    {item.catalogWarnings.map((warning) => warningNames[warning]).join(', ')}.
                    Reserva preservada.
                  </p>
                )}
                <button type="button" disabled={locked} onClick={() => void openDetail(item.id)}>
                  Ver detalhes do agendamento
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            disabled={locked || page <= 1}
            onClick={() => {
              setPage(page - 1);
              setDetail(null);
            }}
          >
            Agendamentos anteriores
          </button>
          <button
            type="button"
            disabled={locked || page * agenda.pageSize >= agenda.total}
            onClick={() => {
              setPage(page + 1);
              setDetail(null);
            }}
          >
            Próximos agendamentos
          </button>
        </>
      )}
      {detail && (
        <article className="appointment-detail">
          <h3>Detalhes do agendamento</h3>
          <p>
            {detail.localDate} às {detail.localTime} · {detail.timezone}
          </p>
          <p>
            {detail.service.name} · {detail.service.durationMinutes} min ·{' '}
            {money(detail.service.priceCents)}
          </p>
          <p>Profissional: {detail.professional.name}</p>
          <p>
            {detail.client
              ? `Cliente cadastrado: ${detail.client.name} · ${detail.client.phone} · ${detail.client.email}`
              : `Cliente de balcão: ${detail.walkInContact?.name ?? 'Contato não registrado'} · ${detail.walkInContact?.phone ?? ''} (sem conta vinculada)`}
          </p>
          <p>Status: {statusNames[detail.status]}</p>
          {detail.catalogWarnings.length > 0 && (
            <p role="alert">
              {detail.catalogWarnings.map((warning) => warningNames[warning]).join(', ')}. Esta
              reserva e seu horário estão preservados.
            </p>
          )}
          <button type="button" disabled={locked} onClick={() => void openDetail(detail.id)}>
            Atualizar detalhes e histórico
          </button>
          <h4>Histórico</h4>
          <ul>
            {detail.events.map((event) => (
              <li key={event.id}>
                {event.type} em {formatTime(event.createdAt)} · Responsável: {event.actorUser.name}{' '}
                ({event.actorUser.role}) · {event.actorUserId}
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
          {detail.status === 'CONFIRMED' ? (
            <>
              <p>
                Cancelamento e reagendamento antes do início; conclusão e não comparecimento a
                partir do início.
              </p>
              <button
                type="button"
                disabled={locked || !detail.allowedActions.cancel}
                onClick={() => setAction('cancel')}
              >
                Cancelar agendamento
              </button>
              <button
                type="button"
                disabled={locked || !detail.allowedActions.reschedule}
                onClick={() => {
                  setAction('reschedule');
                  setSlots(null);
                  setSelected('');
                }}
              >
                Reagendar
              </button>
              <button
                type="button"
                disabled={locked || !detail.allowedActions.finish}
                onClick={() => {
                  setAction('finish');
                  setOutcome('COMPLETED');
                }}
              >
                Marcar como concluído
              </button>
              <button
                type="button"
                disabled={locked || !detail.allowedActions.finish}
                onClick={() => {
                  setAction('finish');
                  setOutcome('NO_SHOW');
                }}
              >
                Marcar não comparecimento
              </button>
            </>
          ) : (
            <p>Estado final: alterações comuns e novas transições estão bloqueadas.</p>
          )}
          {action && detail.status === 'CONFIRMED' && (
            <fieldset disabled={locked}>
              <legend>
                {action === 'finish'
                  ? `Confirmar: ${statusNames[outcome]}`
                  : action === 'cancel'
                    ? 'Confirmar cancelamento'
                    : 'Revisar novo horário'}
              </legend>
              <label>
                {action === 'finish' ? 'Observação (opcional)' : 'Motivo obrigatório'}
                <textarea
                  value={reason}
                  maxLength={500}
                  required={action !== 'finish'}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              {action === 'reschedule' && (
                <>
                  <label>
                    Nova data ({detail.timezone})
                    <input
                      type="date"
                      value={newDate}
                      onChange={(event) => {
                        setNewDate(event.target.value);
                        setSlots(null);
                        setSelected('');
                      }}
                    />
                  </label>
                  <button type="button" disabled={!newDate} onClick={() => void findSlots()}>
                    Buscar horários
                  </button>
                  {slots && !slots.slots.length && <p>Nenhum horário disponível nesta data.</p>}
                  {slots && (
                    <label>
                      Novo horário
                      <select
                        value={selected}
                        onChange={(event) => setSelected(event.target.value)}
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
                  {selected && (
                    <p>
                      De {detail.localDate} às {detail.localTime} para {slots?.date} às{' '}
                      {slots?.slots.find((slot) => slot.startAt === selected)?.localTime}. Duração e
                      valor preservados: {detail.service.durationMinutes} min,{' '}
                      {money(detail.service.priceCents)}.
                    </p>
                  )}
                </>
              )}
              <button
                type="button"
                disabled={
                  (action !== 'finish' && !reason.trim()) || (action === 'reschedule' && !selected)
                }
                onClick={() => void change()}
              >
                Confirmar ação
              </button>
              <button type="button" onClick={() => setAction(null)}>
                Voltar sem alterar
              </button>
            </fieldset>
          )}
          {busy && <p role="status">Processando alteração…</p>}
          <button
            type="button"
            disabled={locked}
            onClick={() => {
              setDetail(null);
              setAction(null);
            }}
          >
            Fechar detalhes
          </button>
        </article>
      )}
    </section>
  );
}
