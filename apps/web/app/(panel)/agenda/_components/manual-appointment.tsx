'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { ApiError, api } from '../../../../lib/api';
import {
  appointmentRequest,
  type ClientOption,
  type ManagementAppointment,
  type Page,
  type Slots,
} from '../../../../lib/appointments';
import { useCatalog } from '../../../../lib/hooks/use-catalog';
import { keys } from '../../../../lib/query-keys';
import { ClientSearch } from './client-search';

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
  initialSelection,
  onCreated,
  onLocked,
  onError,
}: {
  managerId: string;
  initialSelection?: { professionalId: string; date: string; localTime: string };
  onCreated: (appointment: ManagementAppointment) => void;
  onLocked: (locked: boolean) => void;
  onError: (error: unknown) => void;
}) {
  const queryClient = useQueryClient();
  const catalogQuery = useCatalog();

  const services = (catalogQuery.data?.services ?? []).filter(({ active }) => active);
  const professionals = (catalogQuery.data?.professionals ?? []).filter(({ active }) => active);
  const loading = catalogQuery.isPending;

  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(pendingCreations.has(managerId));
  const [kind, setKind] = useState<'REGISTERED' | 'WALK_IN'>('REGISTERED');
  const [search, setSearch] = useState('');
  const [clients, setClients] = useState<Page<{ clients: ClientOption[] }> | null>(null);
  const [client, setClient] = useState<ClientOption | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [professionalId, setProfessionalId] = useState(initialSelection?.professionalId ?? '');
  const [date, setDate] = useState(initialSelection?.date ?? '');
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

  useEffect(() => {
    if (!catalogQuery.data) return;

    const activeServices = catalogQuery.data.services.filter(({ active }) => active);
    const activeProfessionals = catalogQuery.data.professionals.filter(({ active }) => active);

    setServiceId((current) =>
      activeServices.some((item) => item.id === current) ? current : '',
    );
    setProfessionalId((current) =>
      activeProfessionals.some((item) => item.id === current) ? current : '',
    );
    setSlots(null);
    setSelected('');
  }, [catalogQuery.data]);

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
      <h3 id="manual-title" className="sr-only">
        Novo agendamento manual
      </h3>
      <p>
        Mesma janela do app: antecedência mínima de 1 hora e início até 30 dias. O horário é
        revalidado na confirmação.
      </p>
      {initialSelection && (
        <p>
          Horário pretendido: {initialSelection.date} às {initialSelection.localTime}. Consulte a
          disponibilidade para o serviço escolhido.
        </p>
      )}
      {loading && <p role="status">Carregando catálogo…</p>}
      {error && <p role="alert">{error}</p>}
      {uncertain && (
        <>
          <p role="alert">
            Resultado incerto. Mantenha esta página aberta e recupere a mesma tentativa antes de
            criar outra.
          </p>
          <Button type="button" disabled={busy} onClick={() => void confirm(true)}>
            Recuperar criação incerta
          </Button>
        </>
      )}
      <fieldset disabled={loading || busy || uncertain}>
        <legend>Cliente e serviço</legend>
        <Button
          type="button"
          onClick={() => void queryClient.invalidateQueries({ queryKey: keys.catalog() })}
        >
          Atualizar catálogo
        </Button>
        {!loading && !services.length && (
          <p>Nenhum serviço ativo disponível. Configure o catálogo primeiro.</p>
        )}
        <ClientSearch
          kind={kind}
          onKindChange={setKind}
          search={search}
          onSearchChange={(value) => {
            setSearch(value);
            setClients(null);
            setClient(null);
          }}
          clients={clients}
          client={client}
          onClientSelect={setClient}
          name={name}
          onNameChange={setName}
          phone={phone}
          onPhoneChange={setPhone}
          onSearch={findClients}
        />
        <label>
          Serviço
          <select
            value={serviceId}
            onChange={(event) => {
              setServiceId(event.target.value);
              setProfessionalId(
                professionals.some(
                  (professional) =>
                    professional.id === initialSelection?.professionalId &&
                    professional.serviceIds.includes(event.target.value),
                )
                  ? (initialSelection?.professionalId ?? '')
                  : '',
              );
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
          <Input
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              resetSlots();
            }}
          />
        </label>
        <Button
          type="button"
          disabled={!serviceId || !professionalId || !date}
          onClick={() =>
            void task(async () => {
              resetSlots();
              const result = await api<Slots>(
                `/availability/slots?${new URLSearchParams({ serviceId, professionalId, date })}`,
                undefined,
                'GET',
              );
              setSlots(result);
              setSelected(
                result.slots.find((slot) => slot.localTime === initialSelection?.localTime)
                  ?.startAt ?? '',
              );
            })
          }
        >
          Buscar horários disponíveis
        </Button>
        {initialSelection &&
          slots &&
          !slots.slots.some((slot) => slot.localTime === initialSelection.localTime) && (
            <p role="status">
              O horário pretendido não está disponível para o serviço escolhido. Selecione outro
              horário retornado pela consulta.
            </p>
          )}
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
        <Button
          type="button"
          disabled={
            !selected ||
            (kind === 'REGISTERED' ? !client : name.trim().length < 2 || phone.trim().length < 8)
          }
          onClick={() => void confirm()}
        >
          Confirmar agendamento manual
        </Button>
      </fieldset>
      {busy && <p role="status">Processando…</p>}
    </section>
  );
}

function money(cents: number) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
}
