'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../../../lib/api';
import {
  appointmentRequest,
  type DailyAgenda,
  type ManagementAppointment,
} from '../../../lib/appointments';
import { catalogRequest, money, type Professional } from '../../../lib/catalog';

type Slots = { date: string; timezone: string; slots: { startAt: string; localTime: string }[] };

type Policy = { today: string; timezone: string };

export function AgendaManager({ onSessionExpired }: { onSessionExpired: () => void }) {
  const [date, setDate] = useState('');
  const [professionalId, setProfessionalId] = useState('');
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [agenda, setAgenda] = useState<DailyAgenda | null>(null);
  const [detail, setDetail] = useState<ManagementAppointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [reason, setReason] = useState('');
  const [newDate, setNewDate] = useState('');
  const [slots, setSlots] = useState<Slots | null>(null);
  const [selected, setSelected] = useState('');
  const [action, setAction] = useState<'cancel' | 'reschedule' | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const pending = useRef<{
    id: string;
    action: 'cancel' | 'reschedule';
    body: { reason: string; startAt?: string };
    key: string;
  } | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const [error, setError] = useState('');

  const fail = useCallback(
    (cause: unknown) => {
      if (cause instanceof ApiError && [401, 403].includes(cause.status)) {
        onSessionExpired();

        return;
      }

      setError(cause instanceof Error ? cause.message : 'Não foi possível carregar a agenda.');
    },
    [onSessionExpired],
  );

  const load = useCallback(
    async (selectedDate: string, selectedProfessional: string, background = false) => {
      if (!selectedDate) return;
      if (!background) setLoading(true);
      setError('');

      try {
        const params = new URLSearchParams({ date: selectedDate });
        if (selectedProfessional) params.set('professionalId', selectedProfessional);
        const result = await appointmentRequest<DailyAgenda>(`?${params}`);

        setAgenda(result);
        setDetail((current) =>
          current &&
          (pending.current?.id === current.id ||
            result.appointments.some(({ id }) => id === current.id))
            ? current
            : null,
        );
      } catch (cause) {
        fail(cause);
      } finally {
        if (!background) setLoading(false);
      }
    },
    [fail],
  );

  useEffect(() => {
    let active = true;

    Promise.all([
      api<Policy>('/availability/policy', undefined, 'GET'),
      catalogRequest<Professional[]>('professionals'),
    ])
      .then(([policy, availableProfessionals]) => {
        if (!active) return;

        setDate(policy.today);
        setProfessionals(availableProfessionals);
        void load(policy.today, '');
      })
      .catch(fail);

    return () => {
      active = false;
    };
  }, [fail, load]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible' && date) void load(date, professionalId, true);
    };
    const timer = window.setInterval(refresh, 30_000);

    window.addEventListener('focus', refresh);

    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [date, load, professionalId]);

  async function openDetail(id: string) {
    if (pending.current) {
      setError('Recupere a alteração incerta antes de abrir outro agendamento.');
      return;
    }

    setError('');
    setAction(null);
    setSlots(null);
    setSelected('');
    setReason('');

    try {
      setDetail(await appointmentRequest<ManagementAppointment>(`/${id}`));
    } catch (cause) {
      fail(cause);
    }
  }

  async function change(recover = false) {
    if (busy) return;

    const attempt = recover
      ? pending.current
      : detail && action && reason.trim()
        ? {
            id: detail.id,
            action,
            body: {
              reason: reason.trim(),
              ...(action === 'reschedule' ? { startAt: selected } : {}),
            },
            key: crypto.randomUUID(),
          }
        : null;

    if (!attempt || (attempt.action === 'reschedule' && !attempt.body.startAt)) return;
    if (pending.current && !recover) return;

    pending.current = attempt;
    setBusy(true);
    setError('');
    setNotice('');

    try {
      await appointmentRequest<ManagementAppointment>(
        `/${attempt.id}/${attempt.action}`,
        attempt.body,
        'POST',
        attempt.key,
      );
      pending.current = null;
      setUncertain(false);
      setAction(null);
      await load(date, professionalId);
      await openDetail(attempt.id);
      setNotice(
        attempt.action === 'cancel'
          ? 'Agendamento cancelado e horário liberado.'
          : 'Reagendamento confirmado.',
      );
    } catch (cause) {
      if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) {
        pending.current = null;
        setUncertain(false);
      } else {
        setUncertain(true);
      }

      fail(cause);
    } finally {
      setBusy(false);
    }
  }

  async function findSlots() {
    if (!detail || busy) return;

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

  return (
    <section aria-labelledby="agenda-title" className="agenda">
      <h2 id="agenda-title">Agenda diária</h2>
      <p>Atualização automática a cada 30 segundos enquanto esta página estiver visível.</p>
      <div className="agenda-filters">
        <label>
          Data no fuso do estabelecimento
          <input
            disabled={busy || uncertain}
            type="date"
            value={date}
            onChange={(event) => {
              const value = event.target.value;
              setDate(value);
              setDetail(null);
              void load(value, professionalId);
            }}
          />
        </label>
        <label>
          Profissional
          <select
            disabled={busy || uncertain}
            value={professionalId}
            onChange={(event) => {
              const value = event.target.value;
              setProfessionalId(value);
              setDetail(null);
              void load(date, value);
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
      </div>
      <button
        type="button"
        disabled={loading || busy || uncertain || !date}
        onClick={() => void load(date, professionalId)}
      >
        {loading ? 'Atualizando…' : 'Atualizar agenda'}
      </button>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      {uncertain && (
        <p role="alert">
          Resultado incerto. Mantenha esta página aberta e recupere a tentativa com a mesma chave.
        </p>
      )}
      {uncertain && (
        <button type="button" disabled={busy} onClick={() => void change(true)}>
          Recuperar alteração incerta
        </button>
      )}
      {loading && <p role="status">Carregando agenda…</p>}
      {agenda && !loading && (
        <>
          <p>
            {agenda.date} · {agenda.timezone}
          </p>
          {!agenda.appointments.length && <p>Nenhum agendamento para os filtros selecionados.</p>}
          <ul>
            {agenda.appointments.map((appointment) => (
              <li key={appointment.id}>
                <strong>{appointment.localTime}</strong> — {appointment.service.name} com{' '}
                {appointment.professional.name}
                <p>
                  {appointment.client?.name ?? 'Cliente de balcão'} · {appointment.status}
                </p>
                <button
                  type="button"
                  disabled={busy || uncertain}
                  onClick={() => void openDetail(appointment.id)}
                >
                  Ver detalhes do agendamento
                </button>
              </li>
            ))}
          </ul>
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
            Cliente: {detail.client?.name ?? 'Balcão'}
            {detail.client ? ` · ${detail.client.phone} · ${detail.client.email}` : ''}
          </p>
          <p>Status: {detail.status}</p>
          <h4>Histórico</h4>
          <ul>
            {detail.events.map((event) => (
              <li key={event.id}>
                {event.type} em {formatTime(event.createdAt)} · Responsável: {event.actorUserId}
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
          {detail.status === 'CONFIRMED' && (
            <>
              <p>Alterações permitidas antes do início, com motivo obrigatório.</p>
              <button
                type="button"
                disabled={busy || uncertain}
                onClick={() => setAction('cancel')}
              >
                Cancelar agendamento
              </button>
              <button
                type="button"
                disabled={busy || uncertain}
                onClick={() => {
                  setAction('reschedule');
                  setSlots(null);
                  setSelected('');
                }}
              >
                Reagendar
              </button>
            </>
          )}
          {action && (
            <fieldset disabled={busy || uncertain}>
              <legend>
                {action === 'cancel' ? 'Confirmar cancelamento' : 'Escolher e revisar novo horário'}
              </legend>
              <label>
                Motivo obrigatório
                <textarea
                  value={reason}
                  maxLength={500}
                  required
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              {action === 'reschedule' && (
                <>
                  <label>
                    Nova data no fuso {detail.timezone}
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
                disabled={!reason.trim() || (action === 'reschedule' && !selected)}
                onClick={() => void change()}
              >
                Confirmar {action === 'cancel' ? 'cancelamento' : 'reagendamento'}
              </button>
              <button type="button" onClick={() => setAction(null)}>
                Voltar sem alterar
              </button>
            </fieldset>
          )}
          {busy && <p role="status">Processando alteração…</p>}
          <button type="button" disabled={busy || uncertain} onClick={() => setDetail(null)}>
            Fechar detalhes
          </button>
        </article>
      )}
    </section>
  );
}
