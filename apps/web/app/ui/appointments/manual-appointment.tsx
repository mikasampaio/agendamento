'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api } from '../../../lib/api';
import {
  appointmentRequest,
  type ClientOption,
  type ManagementAppointment,
  type Page,
} from '../../../lib/appointments';
import {
  CATALOG_CHANGED,
  catalogRequest,
  money,
  type Professional,
  type Service,
} from '../../../lib/catalog';

type Slots = { date: string; timezone: string; slots: { startAt: string; localTime: string }[] };
type ManualBody = {
  serviceId: string;
  professionalId: string;
  startAt: string;
  expectedServiceName: string;
  expectedPriceCents: number;
  expectedDurationMinutes: number;
  customer:
    | { kind: 'REGISTERED'; clientId: string }
    | { kind: 'WALK_IN'; name: string; phone: string };
};

const pendingCreations = new Map<string, { body: ManualBody; key: string }>();

export const hasPendingManualCreation = (managerId: string) => pendingCreations.has(managerId);

export function ManualAppointment({
  managerId,
  onCreated,
  onLocked,
  onError,
}: {
  managerId: string;
  onCreated: (appointment: ManagementAppointment) => void;
  onLocked: (locked: boolean) => void;
  onError: (error: unknown) => void;
}) {
  const [services, setServices] = useState<Service[]>([]);
  const [professionals, setProfessionals] = useState<Professional[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(pendingCreations.has(managerId));
  const [kind, setKind] = useState<'REGISTERED' | 'WALK_IN'>('REGISTERED');
  const [search, setSearch] = useState('');
  const [clients, setClients] = useState<Page<{ clients: ClientOption[] }> | null>(null);
  const [client, setClient] = useState<ClientOption | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [professionalId, setProfessionalId] = useState('');
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<Slots | null>(null);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const pending = useRef<{ body: ManualBody; key: string } | null>(
    pendingCreations.get(managerId) ?? null,
  );
  const running = useRef(false);
  const service = services.find(({ id }) => id === serviceId);

  const fail = useCallback(
    (cause: unknown) => {
      setError(cause instanceof Error ? cause.message : 'Não foi possível concluir.');
      onError(cause);
    },
    [onError],
  );

  useEffect(() => {
    onLocked(busy || uncertain);
  }, [busy, uncertain, onLocked]);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError('');
    setSlots(null);
    setSelected('');

    try {
      const [availableServices, availableProfessionals] = await Promise.all([
        catalogRequest<Service[]>('services'),
        catalogRequest<Professional[]>('professionals'),
      ]);
      setServiceId((current) =>
        availableServices.some((item) => item.id === current && item.active) ? current : '',
      );
      setProfessionalId((current) =>
        availableProfessionals.some((item) => item.id === current && item.active) ? current : '',
      );
      setServices(availableServices.filter(({ active }) => active));
      setProfessionals(availableProfessionals.filter(({ active }) => active));
    } catch (cause) {
      fail(cause);
    } finally {
      setLoading(false);
    }
  }, [fail]);

  // Catalog is loaded when the form opens; confirmation always revalidates on the server.
  useEffect(() => {
    void loadCatalog();
    const refresh = () => {
      void loadCatalog();
    };
    window.addEventListener(CATALOG_CHANGED, refresh);

    return () => window.removeEventListener(CATALOG_CHANGED, refresh);
  }, [loadCatalog]);

  async function task(action: () => Promise<void>) {
    if (running.current) return;

    running.current = true;
    setBusy(true);
    setError('');

    try {
      await action();
    } catch (cause) {
      fail(cause);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  async function findClients(page = 1) {
    await task(async () => {
      const result = await appointmentRequest<Page<{ clients: ClientOption[] }>>(
        `/clients?${new URLSearchParams({ search, page: String(page), pageSize: '10' })}`,
      );
      setClients(result);
    });
  }

  async function confirm(recover = false) {
    const body: ManualBody | null =
      service && professionalId && selected && (kind === 'WALK_IN' || client)
        ? {
            serviceId,
            professionalId,
            startAt: selected,
            expectedServiceName: service.name,
            expectedPriceCents: service.priceCents,
            expectedDurationMinutes: service.durationMinutes,
            customer:
              kind === 'REGISTERED' && client
                ? { kind: 'REGISTERED', clientId: client.id }
                : { kind: 'WALK_IN', name: name.trim(), phone: phone.trim() },
          }
        : null;
    const attempt = recover ? pending.current : body ? { body, key: crypto.randomUUID() } : null;

    if (!attempt || (!recover && pending.current)) return;

    await task(async () => {
      pending.current = attempt;
      pendingCreations.set(managerId, attempt);

      try {
        const result = await appointmentRequest<ManagementAppointment>(
          '',
          attempt.body,
          'POST',
          attempt.key,
        );
        pending.current = null;
        pendingCreations.delete(managerId);
        setUncertain(false);
        setSelected('');
        setSlots(null);
        onCreated(result);
      } catch (cause) {
        if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) {
          pending.current = null;
          pendingCreations.delete(managerId);
          setUncertain(false);
        } else setUncertain(true);

        throw cause;
      }
    });
  }

  const resetSlots = () => {
    setSlots(null);
    setSelected('');
  };

  return (
    <section aria-labelledby="manual-title">
      <h3 id="manual-title">Novo agendamento manual</h3>
      <p>
        Mesma janela do app: antecedência mínima de 1 hora e início até 30 dias. O horário é
        revalidado na confirmação.
      </p>
      {loading && <p role="status">Carregando catálogo…</p>}
      {error && <p role="alert">{error}</p>}
      {uncertain && (
        <>
          <p role="alert">
            Resultado incerto. Mantenha esta página aberta e recupere a mesma tentativa antes de
            criar outra.
          </p>
          <button type="button" disabled={busy} onClick={() => void confirm(true)}>
            Recuperar criação incerta
          </button>
        </>
      )}
      <fieldset disabled={loading || busy || uncertain}>
        <legend>Cliente e serviço</legend>
        <button type="button" onClick={() => void loadCatalog()}>
          Atualizar catálogo
        </button>
        {!loading && !services.length && (
          <p>Nenhum serviço ativo disponível. Configure o catálogo primeiro.</p>
        )}
        <label>
          Tipo de cliente
          <select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
            <option value="REGISTERED">Cliente cadastrado</option>
            <option value="WALK_IN">Cliente de balcão</option>
          </select>
        </label>
        {kind === 'REGISTERED' ? (
          <>
            <label>
              Buscar por nome, e-mail ou telefone
              <input
                value={search}
                maxLength={100}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setClients(null);
                  setClient(null);
                }}
              />
            </label>
            <button
              type="button"
              disabled={search.trim().length < 2}
              onClick={() => void findClients()}
            >
              Buscar clientes
            </button>
            {clients && !clients.clients.length && (
              <p>Nenhum cliente encontrado. Use balcão se a pessoa não tiver conta.</p>
            )}
            {clients && (
              <>
                <ul>
                  {clients.clients.map((candidate) => (
                    <li key={candidate.id}>
                      <button
                        type="button"
                        aria-pressed={client?.id === candidate.id}
                        onClick={() => setClient(candidate)}
                      >
                        {candidate.name} · {candidate.email} · {candidate.phone}
                      </button>
                    </li>
                  ))}
                </ul>
                <p>
                  Página {clients.page} · {clients.total} resultado(s)
                </p>
                <button
                  type="button"
                  disabled={clients.page <= 1}
                  onClick={() => void findClients(clients.page - 1)}
                >
                  Clientes anteriores
                </button>
                <button
                  type="button"
                  disabled={clients.page * clients.pageSize >= clients.total}
                  onClick={() => void findClients(clients.page + 1)}
                >
                  Próximos clientes
                </button>
              </>
            )}
            {client && (
              <p>
                Conta selecionada: {client.name} · {client.email}
              </p>
            )}
          </>
        ) : (
          <>
            <p>
              Este contato pertence apenas à reserva. Mesmo telefone de uma conta não cria vínculo
              nem acesso.
            </p>
            <label>
              Nome do cliente de balcão
              <input
                value={name}
                minLength={2}
                maxLength={100}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <label>
              Telefone do cliente de balcão
              <input
                type="tel"
                value={phone}
                maxLength={25}
                onChange={(event) => setPhone(event.target.value)}
              />
            </label>
          </>
        )}
        <label>
          Serviço
          <select
            value={serviceId}
            onChange={(event) => {
              setServiceId(event.target.value);
              setProfessionalId('');
              resetSlots();
            }}
          >
            <option value="">Selecione</option>
            {services.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {money(item.priceCents)} · {item.durationMinutes} min
              </option>
            ))}
          </select>
        </label>
        <label>
          Profissional
          <select
            value={professionalId}
            onChange={(event) => {
              setProfessionalId(event.target.value);
              resetSlots();
            }}
          >
            <option value="">Selecione</option>
            {professionals
              .filter(({ serviceIds }) => serviceIds.includes(serviceId))
              .map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Data no fuso do estabelecimento
          <input
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              resetSlots();
            }}
          />
        </label>
        <button
          type="button"
          disabled={!serviceId || !professionalId || !date}
          onClick={() =>
            void task(async () => {
              resetSlots();
              setSlots(
                await api<Slots>(
                  `/availability/slots?${new URLSearchParams({ serviceId, professionalId, date })}`,
                  undefined,
                  'GET',
                ),
              );
            })
          }
        >
          Buscar horários disponíveis
        </button>
        {slots && !slots.slots.length && <p>Nenhum horário disponível nesta data.</p>}
        {slots && (
          <label>
            Horário ({slots.timezone})
            <select value={selected} onChange={(event) => setSelected(event.target.value)}>
              <option value="">Selecione</option>
              {slots.slots.map((slot) => (
                <option key={slot.startAt} value={slot.startAt}>
                  {slot.localTime}
                </option>
              ))}
            </select>
          </label>
        )}
        {service && selected && (
          <p>
            Revise: {kind === 'REGISTERED' ? (client?.name ?? 'Selecione uma conta') : name} ·{' '}
            {service.name} · {professionals.find(({ id }) => id === professionalId)?.name} ·{' '}
            {slots?.date} às {slots?.slots.find((slot) => slot.startAt === selected)?.localTime} (
            {slots?.timezone}) · {service.durationMinutes} min · {money(service.priceCents)}.
          </p>
        )}
        <button
          type="button"
          disabled={
            !selected ||
            (kind === 'REGISTERED' ? !client : name.trim().length < 2 || phone.trim().length < 8)
          }
          onClick={() => void confirm()}
        >
          Confirmar agendamento manual
        </button>
      </fieldset>
      {busy && <p role="status">Processando…</p>}
    </section>
  );
}
