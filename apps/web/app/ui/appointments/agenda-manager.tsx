'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError, api } from '../../../lib/api';
import {
  appointmentRequest,
  type DailyAgenda,
  type ManagementAppointment,
} from '../../../lib/appointments';
import { catalogRequest, money, type Professional } from '../../../lib/catalog';

type Policy = { today: string; timezone: string };

export function AgendaManager({ onSessionExpired }: { onSessionExpired: () => void }) {
  const [date, setDate] = useState('');
  const [professionalId, setProfessionalId] = useState('');
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [agenda, setAgenda] = useState<DailyAgenda | null>(null);
  const [detail, setDetail] = useState<ManagementAppointment | null>(null);
  const [loading, setLoading] = useState(true);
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
          current && result.appointments.some(({ id }) => id === current.id) ? current : null,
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
    setError('');

    try {
      setDetail(await appointmentRequest<ManagementAppointment>(`/${id}`));
    } catch (cause) {
      fail(cause);
    }
  }

  return (
    <section aria-labelledby="agenda-title" className="agenda">
      <h2 id="agenda-title">Agenda diária</h2>
      <p>Atualização automática a cada 30 segundos enquanto esta página estiver visível.</p>
      <div className="agenda-filters">
        <label>
          Data no fuso do estabelecimento
          <input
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
        disabled={loading || !date}
        onClick={() => void load(date, professionalId)}
      >
        {loading ? 'Atualizando…' : 'Atualizar agenda'}
      </button>
      {error && <p role="alert">{error}</p>}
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
                <button type="button" onClick={() => void openDetail(appointment.id)}>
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
          <p>Evento inicial registrado em {detail.events[0]?.createdAt ?? 'indisponível'}.</p>
          <button type="button" onClick={() => setDetail(null)}>
            Fechar detalhes
          </button>
        </article>
      )}
    </section>
  );
}
