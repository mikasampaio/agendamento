'use client';

import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { ApiError, isSessionError } from '../../../../lib/api';
import {
  type AppointmentStatus,
  appointmentRequest,
  type ManagementAppointment,
} from '../../../../lib/appointments';
import { type AvailabilityConfiguration, availabilityRequest } from '../../../../lib/catalog';
import { useAgenda } from '../../../../lib/hooks/use-agenda';
import { useAppointment } from '../../../../lib/hooks/use-appointment';
import { useAppointmentSlots } from '../../../../lib/hooks/use-appointment-slots';
import { useAttention } from '../../../../lib/hooks/use-attention';
import { usePolicy } from '../../../../lib/hooks/use-policy';
import { useProfessionals } from '../../../../lib/hooks/use-professionals';
import { keys } from '../../../../lib/query-keys';
import { Drawer } from '../../../_components/drawer';
import { ErrorBanner } from '../../../_components/feedback';
import { Icon, PageHeader } from '../../../_components/panel-ui';
import { useSession } from '../../_components/user-context';
import { AgendaList } from './agenda-list';
import { AppointmentDetail, type ActionForm } from './appointment-detail';
import { AttentionList } from './attention-list';
import { DayGrid } from './day-grid';
import { hasPendingManualCreation, ManualAppointment } from './manual-appointment';

type Attempt = {
  id: string;
  action: 'cancel' | 'reschedule' | 'finish';
  body: { reason?: string; startAt?: string; status?: 'COMPLETED' | 'NO_SHOW' };
  key: string;
};
const statusNames: Record<AppointmentStatus, string> = {
  CONFIRMED: 'Confirmado',
  CANCELLED: 'Cancelado',
  COMPLETED: 'Concluído',
  NO_SHOW: 'Não compareceu',
};
const pendingChanges = new Map<string, Attempt>();

export function AgendaManager() {
  const { userId: managerId, onSessionExpired } = useSession();
  const queryClient = useQueryClient();

  const [initialSelection, setInitialSelection] = useState<
    { professionalId: string; date: string; localTime: string } | undefined
  >();
  const [view, setView] = useState<'agenda' | 'list'>('agenda');
  const [today, setToday] = useState('');
  const [date, setDate] = useState('');
  const [professionalId, setProfessionalId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [attentionPage, setAttentionPage] = useState(1);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [actionForm, setActionForm] = useState<ActionForm>(null);
  const [busy, setBusy] = useState(false);
  const [manualOpen, setManualOpen] = useState(hasPendingManualCreation(managerId));
  const [manualLocked, setManualLocked] = useState(false);
  const [notice, setNotice] = useState('');
  const [mutationError, setMutationError] = useState('');
  const [uncertain, setUncertain] = useState(pendingChanges.has(managerId));
  const pending = useRef<Attempt | null>(pendingChanges.get(managerId) ?? null);
  const running = useRef(false);

  const policyQuery = usePolicy();
  const agendaQuery = useAgenda({ date, page, professionalId, status });
  const attentionQuery = useAttention(attentionPage);
  const professionalsQuery = useProfessionals();
  const detailQuery = useAppointment(detailId);
  const slotsQuery = useAppointmentSlots(
    detailId,
    actionForm?.kind === 'reschedule' ? actionForm.newDate : '',
  );

  const availabilityQueries = useQueries({
    queries: (professionalsQuery.data ?? []).map((professional) => ({
      queryKey: keys.availability(professional.id),
      queryFn: () => availabilityRequest<AvailabilityConfiguration>(professional.id),
      staleTime: 5 * 60_000,
    })),
  });

  const agenda = agendaQuery.data ?? null;
  const attention = attentionQuery.data ?? null;
  const professionals = professionalsQuery.data ?? [];
  const configurations = Object.fromEntries(
    availabilityQueries
      .map((q, i) => [professionals[i]?.id ?? '', q.data])
      .filter(([id, data]) => id && data),
  ) as Record<string, AvailabilityConfiguration>;
  const detail = detailQuery.data ?? null;
  const slots = slotsQuery.data ?? null;
  const loading = agendaQuery.isPending && !!date;
  const queryError =
    agendaQuery.error?.message ??
    attentionQuery.error?.message ??
    professionalsQuery.error?.message ??
    detailQuery.error?.message ??
    slotsQuery.error?.message ??
    '';
  const error = mutationError || queryError;
  const locked = busy || detailQuery.isFetching || slotsQuery.isFetching || uncertain || manualLocked;

  useEffect(() => {
    if (policyQuery.data?.today && !today) {
      setDate(policyQuery.data.today);
      setToday(policyQuery.data.today);
    }
  }, [policyQuery.data, today]);

  useEffect(() => {
    const err = agendaQuery.error ?? attentionQuery.error ?? professionalsQuery.error;
    if (err && isSessionError(err)) onSessionExpired();
  }, [agendaQuery.error, attentionQuery.error, professionalsQuery.error, onSessionExpired]);

  const fail = useCallback(
    (cause: unknown) => {
      if (isSessionError(cause)) {
        onSessionExpired();
        return;
      }

      setMutationError(cause instanceof Error ? cause.message : 'Não foi possível concluir.');
    },
    [onSessionExpired],
  );

  function openDetail(id: string) {
    if (locked || pending.current) return;

    setDetailId(id);
    setMutationError('');
    setActionForm(null);
  }

  async function change(recover = false) {
    if (running.current || manualLocked) return;

    const attempt: Attempt | null = recover
      ? pending.current
      : detail && actionForm
        ? {
            id: detail.id,
            action: actionForm.kind,
            body: {
              ...(actionForm.reason.trim() ? { reason: actionForm.reason.trim() } : {}),
              ...(actionForm.kind === 'reschedule' ? { startAt: actionForm.selected } : {}),
              ...(actionForm.kind === 'finish' ? { status: actionForm.outcome } : {}),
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
    setMutationError('');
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
      setActionForm(null);
      queryClient.setQueryData(keys.appointment(attempt.id), result);
      await queryClient.invalidateQueries({ queryKey: ['agenda'] });
      await queryClient.invalidateQueries({ queryKey: ['attention'] });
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
    if (!detailId || locked || actionForm?.kind !== 'reschedule') return;

    setMutationError('');
    setActionForm({ ...actionForm, selected: '' });
    const result = await slotsQuery.refetch();
    if (result.status === 'error' && result.error) fail(result.error);
  }


  const resetFilters = () => {
    setPage(1);
    setDetailId(null);
    setActionForm(null);
  };

  return (
    <section aria-labelledby="agenda-title" className="agenda">
      <PageHeader
        title="Agenda"
        subtitle={
          date
            ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'UTC' }).format(
                new Date(`${date}T12:00:00Z`),
              )
            : 'Carregando data…'
        }
      >
        <Button
          className="primary-action"
          type="button"
          disabled={locked}
          onClick={() => {
            setInitialSelection(undefined);
            setManualOpen(!manualOpen);
          }}
        >
          <Icon name="plus" />
          {manualOpen ? 'Fechar criação manual' : 'Novo agendamento'}
        </Button>
      </PageHeader>
      <div className="panel-content">
        <h2 id="agenda-title" className="sr-only">
          Agenda e operação do dia
        </h2>
        {manualOpen && (
          <Drawer title="Novo agendamento" locked={locked} onClose={() => setManualOpen(false)}>
            <ManualAppointment
              managerId={managerId}
              initialSelection={initialSelection}
              onLocked={setManualLocked}
              onError={fail}
              onCreated={(reservation) => {
                setNotice('Agendamento manual confirmado.');
                setManualOpen(false);
                setManualLocked(false);
                setDate(reservation.localDate);
                setProfessionalId('');
                setStatus('');
                setPage(1);
                setDetailId(reservation.id);
                void queryClient.invalidateQueries({ queryKey: ['agenda'] });
              }}
            />
          </Drawer>
        )}
        <div className="agenda-toolbar">
          <fieldset disabled={locked} className="agenda-filters">
            <legend className="sr-only">Filtros da agenda</legend>
            <div className="date-navigation">
              <Button
                type="button"
                aria-label="Dia anterior"
                disabled={!date}
                onClick={() => {
                  const day = new Date(`${date}T12:00:00Z`);
                  day.setUTCDate(day.getUTCDate() - 1);
                  setDate(day.toISOString().slice(0, 10));
                  resetFilters();
                }}
              >
                <Icon name="previous" />
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setDate(today);
                  resetFilters();
                }}
              >
                Hoje
              </Button>
              <Button
                type="button"
                aria-label="Próximo dia"
                disabled={!date}
                onClick={() => {
                  const day = new Date(`${date}T12:00:00Z`);
                  day.setUTCDate(day.getUTCDate() + 1);
                  setDate(day.toISOString().slice(0, 10));
                  resetFilters();
                }}
              >
                <Icon name="next" />
              </Button>
            </div>
            <label>
              <span className="sr-only">Data no fuso do estabelecimento</span>
              <Input
                type="date"
                value={date}
                onChange={(event) => {
                  setDate(event.target.value);
                  resetFilters();
                }}
              />
            </label>
            <label>
              <span className="sr-only">Profissional</span>
              <select
                value={professionalId}
                onChange={(event) => {
                  setProfessionalId(event.target.value);
                  resetFilters();
                }}
              >
                <option value="">Todos os profissionais</option>
                {professionals.map((professional) => (
                  <option key={professional.id} value={professional.id}>
                    {professional.name}
                    {professional.active ? '' : ' (inativo)'}
                  </option>
                ))}
              </select>
            </label>
          </fieldset>
          <div className="view-switch">
            <Button
              type="button"
              aria-pressed={view === 'agenda'}
              onClick={() => setView('agenda')}
            >
              <Icon name="grid" />
              Agenda
            </Button>
            <Button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}>
              <Icon name="list" />
              Lista
            </Button>
          </div>
        </div>

        <ErrorBanner error={error} />
        {notice && <p role="status">{notice}</p>}
        {loading && <p role="status">Carregando agenda e avisos…</p>}
        {uncertain && (
          <div role="alert">
            Resultado incerto. Recupere a tentativa com a mesma chave.
            <Button type="button" disabled={busy} onClick={() => void change(true)}>
              Recuperar alteração incerta
            </Button>
          </div>
        )}
        {agenda && !loading && (
          <>
            {!agenda.appointments.length && (
              <div className="agenda-empty" role="status">
                <Icon name="info" />
                <div>
                  <strong>
                    {professionalId || status
                      ? 'Nenhum resultado para os filtros'
                      : 'Nenhum agendamento para este dia'}
                  </strong>
                  <p>Os horários seguem o expediente e os bloqueios de cada profissional.</p>
                </div>
              </div>
            )}
            {view === 'agenda' && (
              <DayGrid
                agenda={agenda}
                professionals={professionals.filter(
                  (professional) =>
                    (!professionalId || professional.id === professionalId) &&
                    (professional.active ||
                      agenda.appointments.some((item) => item.professional.id === professional.id)),
                )}
                configurations={configurations}
                locked={locked}
                onOpen={(id) => openDetail(id)}
                onNew={(professionalId, localTime) => {
                  setInitialSelection({ professionalId, date, localTime });
                  setManualOpen(true);
                }}
              />
            )}
            <AgendaList
              agenda={agenda}
              hidden={view !== 'list'}
              locked={locked}
              page={page}
              onPage={(p) => {
                setPage(p);
                setDetailId(null);
              }}
              onOpenDetail={openDetail}
              status={status}
              onStatusChange={(value) => {
                setStatus(value);
                resetFilters();
              }}
            />
          </>
        )}
        <AttentionList
          attention={attention}
          attentionPage={attentionPage}
          onAttentionPage={setAttentionPage}
          status={status}
          onStatusChange={(value) => {
            setStatus(value);
            resetFilters();
          }}
          locked={locked}
          loading={loading}
          hasDate={!!date}
          onRefresh={() => {
            void agendaQuery.refetch();
            void attentionQuery.refetch();
          }}
          onOpenDetail={openDetail}
          statusNames={statusNames}
        />
        {detailId && (
          <AppointmentDetail
            detail={detail}
            detailPending={detailQuery.isPending}
            onRefreshDetail={() => void detailQuery.refetch()}
            slots={slots}
            actionForm={actionForm}
            onActionForm={setActionForm}
            locked={locked}
            busy={busy}
            notice={notice}
            error={error}
            uncertain={uncertain}
            onClose={() => {
              setDetailId(null);
              setActionForm(null);
            }}
            onRecover={() => void change(true)}
            onChange={() => void change()}
            onFindSlots={() => void findSlots()}
          />
        )}
      </div>
    </section>
  );
}
