'use client';

import { useMutation, useQueries, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, ChevronLeft, ChevronRight, List, Plus, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Pagination } from '../../../../components/pagination';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { NativeSelect } from '../../../../components/ui/native-select';
import { addDays, customerName, localClock, longDate, STATUS_NAMES } from '../../../../lib/agenda';
import { ApiError, isSessionError } from '../../../../lib/api';
import {
  appointmentRequest,
  type ManagementAppointment,
  type ManagementAppointmentSummary,
} from '../../../../lib/appointments';
import { type AvailabilityConfiguration, availabilityRequest } from '../../../../lib/catalog';
import { useAgenda } from '../../../../lib/hooks/use-agenda';
import { useAppointment } from '../../../../lib/hooks/use-appointment';
import { useAttention } from '../../../../lib/hooks/use-attention';
import { usePolicy } from '../../../../lib/hooks/use-policy';
import { useProfessionals } from '../../../../lib/hooks/use-professionals';
import { keys } from '../../../../lib/query-keys';
import { cn } from '../../../../lib/utils';
import { ErrorBanner } from '../../../_components/feedback';
import { PanelDialog } from '../../../_components/panel-dialog';
import { PageHeader } from '../../../_components/panel-ui';
import { useSession } from '../../_components/user-context';
import { AgendaList } from './agenda-list';
import { type AppointmentAction, AppointmentDetail } from './appointment-detail';
import { AttentionList } from './attention-list';
import { DayGrid } from './day-grid';
import { hasPendingManualCreation, ManualAppointment } from './manual-appointment';

type Attempt = {
  id: string;
  action: 'cancel' | 'reschedule' | 'finish' | 'duration';
  body: {
    reason?: string;
    startAt?: string;
    status?: 'COMPLETED' | 'NO_SHOW';
    durationMinutes?: number;
  };
  key: string;
};

/**
 * Alteração cuja resposta não chegou. Fica por gestor até ser recuperada com a MESMA chave de
 * idempotência; enquanto existir, a agenda fica travada para não iniciar outra alteração.
 */
const pendingChanges = new Map<string, Attempt>();

/** "09:00" + 45 → "09:45" (horário civil local; até 24:00). */
function endTime(start: string, durationMinutes: number) {
  const total = Number(start.slice(0, 2)) * 60 + Number(start.slice(3, 5)) + durationMinutes;

  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

const successMessages = {
  finish: 'Atendimento encerrado e histórico atualizado.',
  cancel: 'Agendamento cancelado e horário liberado.',
  reschedule: 'Reagendamento confirmado.',
  duration: 'Duração ajustada. O valor do agendamento não mudou.',
} as const;

// `.panel-main` (panel.css, fora de camadas) estiliza inputs/botões globalmente; `!` vence.
const control = 'min-h-11! bg-white! text-base!';
const iconButton =
  'size-11! min-h-0! rounded-full! border! border-input! bg-white! p-0! hover:bg-muted! disabled:opacity-40';

export function AgendaManager() {
  const { userId: managerId, onSessionExpired } = useSession();
  const queryClient = useQueryClient();

  const [view, setView] = useState<'agenda' | 'list'>('agenda');
  const [date, setDate] = useState('');
  const [professionalId, setProfessionalId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [attentionPage, setAttentionPage] = useState(1);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(hasPendingManualCreation(managerId));
  const [initialSelection, setInitialSelection] = useState<
    { professionalId: string; date: string; localTime: string } | undefined
  >();
  const [manualLocked, setManualLocked] = useState(false);
  const [uncertain, setUncertain] = useState(pendingChanges.has(managerId));
  const [resizeDraft, setResizeDraft] = useState<{
    item: ManagementAppointmentSummary;
    durationMinutes: number;
  } | null>(null);
  const pending = useRef<Attempt | null>(pendingChanges.get(managerId) ?? null);

  const policy = usePolicy();
  const today = policy.data?.today ?? '';
  const agendaQuery = useAgenda({ date, page, professionalId, status });
  const attentionQuery = useAttention(attentionPage);
  const professionalsQuery = useProfessionals();
  const detailQuery = useAppointment(detailId);

  const professionals = professionalsQuery.data ?? [];
  const availabilityQueries = useQueries({
    queries: professionals.map((professional) => ({
      queryKey: keys.availability(professional.id),
      queryFn: () => availabilityRequest<AvailabilityConfiguration>(professional.id),
      staleTime: 5 * 60_000,
    })),
  });
  const configurations = Object.fromEntries(
    availabilityQueries
      .map((query, index) => [professionals[index]?.id ?? '', query.data])
      .filter(([id, data]) => id && data),
  ) as Record<string, AvailabilityConfiguration>;

  const change = useMutation({
    mutationFn: (attempt: Attempt) =>
      appointmentRequest<ManagementAppointment>(
        `/${attempt.id}/${attempt.action}`,
        attempt.body,
        'POST',
        attempt.key,
      ),
  });

  const busy = change.isPending;
  const locked = busy || detailQuery.isFetching || uncertain || manualLocked;
  const agenda = agendaQuery.data ?? null;

  useEffect(() => {
    if (today && !date) setDate(today);
  }, [today, date]);

  useEffect(() => {
    const cause = agendaQuery.error ?? attentionQuery.error ?? professionalsQuery.error;

    if (cause && isSessionError(cause)) onSessionExpired();
  }, [agendaQuery.error, attentionQuery.error, professionalsQuery.error, onSessionExpired]);

  const loadError = [agendaQuery, attentionQuery, professionalsQuery]
    .map((query) => (query.error && !isSessionError(query.error) ? query.error.message : ''))
    .find(Boolean);
  const changeError =
    change.error && !isSessionError(change.error)
      ? change.error instanceof Error
        ? change.error.message
        : 'Não foi possível concluir.'
      : '';
  const detailError =
    changeError ||
    (detailQuery.error && !isSessionError(detailQuery.error) ? detailQuery.error.message : '');

  function selectDate(next: string) {
    setDate(next);
    setPage(1);
    setDetailId(null);
  }

  function openDetail(id: string) {
    if (locked || pending.current) return;

    change.reset();
    setDetailId(id);
  }

  /** Envia (ou recupera) uma alteração com chave de idempotência; `true` quando confirmada. */
  async function run(attempt: Attempt) {
    pending.current = attempt;
    pendingChanges.set(managerId, attempt);

    try {
      const result = await change.mutateAsync(attempt);

      pending.current = null;
      pendingChanges.delete(managerId);
      setUncertain(false);
      queryClient.setQueryData(keys.appointment(attempt.id), result);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['agenda'] }),
        queryClient.invalidateQueries({ queryKey: ['attention'] }),
      ]);
      toast.success(successMessages[attempt.action]);

      return true;
    } catch (cause) {
      if (isSessionError(cause)) onSessionExpired();

      // 4xx é determinístico (nada mudou); falha de rede/5xx fica incerta até recuperar.
      if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) {
        pending.current = null;
        pendingChanges.delete(managerId);
        setUncertain(false);
      } else setUncertain(true);

      return false;
    }
  }

  function submitAction(action: AppointmentAction) {
    if (!detailId || pending.current || busy) return Promise.resolve(false);

    return run({
      id: detailId,
      action: action.kind,
      key: crypto.randomUUID(),
      body: {
        ...(action.reason ? { reason: action.reason } : {}),
        ...(action.kind === 'reschedule' ? { startAt: action.startAt } : {}),
        ...(action.kind === 'finish' ? { status: action.outcome } : {}),
      },
    });
  }

  async function confirmResize() {
    if (!resizeDraft || pending.current || busy) return;

    const confirmed = await run({
      id: resizeDraft.item.id,
      action: 'duration',
      key: crypto.randomUUID(),
      body: { durationMinutes: resizeDraft.durationMinutes },
    });

    // Sucesso ou recusa definitiva (4xx) encerram a prévia; resultado incerto a mantém.
    if (confirmed || !pending.current) setResizeDraft(null);
  }

  const filtered = Boolean(professionalId || status);
  const gridProfessionals = agenda
    ? professionals.filter(
        (professional) =>
          (!professionalId || professional.id === professionalId) &&
          (professional.active ||
            agenda.appointments.some((item) => item.professional.id === professional.id)),
      )
    : [];

  return (
    <div className="min-h-[calc(100dvh-48px)] bg-muted text-base leading-6">
      <PageHeader title="Agenda" subtitle={date ? longDate(date) : 'Carregando data…'}>
        <Button
          type="button"
          className="primary-action min-h-12! text-base!"
          disabled={locked}
          onClick={() => {
            setInitialSelection(undefined);
            setManualOpen(true);
          }}
        >
          <Plus className="size-5" aria-hidden="true" />
          Novo agendamento
        </Button>
      </PageHeader>

      <div className="panel-content grid gap-4">
        <h2 className="sr-only">Agenda e operação do dia</h2>

        <div className="flex flex-col gap-3 rounded-xl border bg-white p-3 shadow-xs xl:flex-row xl:items-center">
          <fieldset disabled={locked} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <legend className="sr-only">Filtros da agenda</legend>

            <Button
              type="button"
              variant="outline"
              className={iconButton}
              aria-label="Dia anterior"
              disabled={!date}
              onClick={() => selectDate(addDays(date, -1))}
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11! rounded-full! border! border-input! bg-white! px-4! hover:bg-muted!"
              disabled={!today || date === today}
              onClick={() => selectDate(today)}
            >
              Hoje
            </Button>
            <Button
              type="button"
              variant="outline"
              className={iconButton}
              aria-label="Próximo dia"
              disabled={!date}
              onClick={() => selectDate(addDays(date, 1))}
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </Button>

            <Input
              type="date"
              aria-label="Data no fuso do estabelecimento"
              value={date}
              onChange={(event) => event.target.value && selectDate(event.target.value)}
              className={cn(control, 'w-auto!')}
            />

            <NativeSelect
              aria-label="Profissional"
              value={professionalId}
              onChange={(event) => {
                setProfessionalId(event.target.value);
                setPage(1);
              }}
              className="w-60"
            >
              <option value="">Todos os profissionais</option>
              {professionals.map((professional) => (
                <option key={professional.id} value={professional.id}>
                  {professional.name}
                  {professional.active ? '' : ' (inativo)'}
                </option>
              ))}
            </NativeSelect>

            <NativeSelect
              aria-label="Status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="w-44"
            >
              <option value="">Todos os status</option>
              {Object.entries(STATUS_NAMES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </NativeSelect>
          </fieldset>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              className="size-11! min-h-0! rounded-full! border-0! bg-transparent! p-0! text-muted-foreground! hover:bg-muted!"
              aria-label="Atualizar agenda e avisos"
              title="Atualizar agenda e avisos"
              disabled={!date || agendaQuery.isFetching}
              onClick={() => {
                void agendaQuery.refetch();
                void attentionQuery.refetch();
              }}
            >
              <RefreshCw
                className={cn('size-4', agendaQuery.isFetching && 'animate-spin')}
                aria-hidden="true"
              />
            </Button>

            <fieldset className="flex rounded-full bg-muted p-1">
              <legend className="sr-only">Visualização</legend>
              {(
                [
                  ['agenda', 'Agenda', CalendarDays],
                  ['list', 'Lista', List],
                ] as const
              ).map(([value, label, ViewIcon]) => (
                <Button
                  key={value}
                  type="button"
                  variant="ghost"
                  aria-pressed={view === value}
                  onClick={() => setView(value)}
                  className={cn(
                    'min-h-9! rounded-full! border-0! px-4! py-1.5! text-sm!',
                    view === value
                      ? 'bg-white! font-semibold! text-foreground! shadow-xs'
                      : 'bg-transparent! text-muted-foreground! hover:bg-transparent! hover:text-foreground!',
                  )}
                >
                  <ViewIcon className="size-4" aria-hidden="true" />
                  {label}
                </Button>
              ))}
            </fieldset>
          </div>
        </div>

        <ErrorBanner error={loadError ?? (!detailId ? changeError : '')} />

        {uncertain && !detailId && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#fedf89] bg-[#fffaeb] px-4 py-3"
          >
            <span>A última alteração ficou sem resposta. Recupere a tentativa para continuar.</span>
            <Button
              type="button"
              variant="outline"
              className="rounded-full! bg-white!"
              disabled={busy}
              onClick={() => pending.current && void run(pending.current)}
            >
              Recuperar alteração
            </Button>
          </div>
        )}

        <AttentionList
          attention={attentionQuery.data ?? null}
          page={attentionPage}
          onPage={setAttentionPage}
          locked={locked}
          onOpenDetail={openDetail}
        />

        {agendaQuery.isPending && date && (
          <p role="status" className="text-muted-foreground">
            Carregando agenda…
          </p>
        )}

        {agenda && view === 'agenda' && (
          <>
            {agenda.appointments.length === 0 && (
              <p className="text-sm text-muted-foreground" role="status">
                {filtered
                  ? 'Nenhum agendamento para os filtros. Clique num horário livre para agendar.'
                  : 'Nenhum agendamento neste dia. Clique num horário livre para agendar.'}
              </p>
            )}
            <DayGrid
              agenda={agenda}
              professionals={gridProfessionals}
              configurations={configurations}
              locked={locked}
              onOpen={openDetail}
              pendingDurations={
                resizeDraft ? { [resizeDraft.item.id]: resizeDraft.durationMinutes } : {}
              }
              onResize={(item, durationMinutes) => {
                if (pending.current || busy) return;

                change.reset();
                setResizeDraft(
                  durationMinutes === item.service.durationMinutes
                    ? null
                    : { item, durationMinutes },
                );
              }}
              onNew={(id, localTime) => {
                setInitialSelection({ professionalId: id, date, localTime });
                setManualOpen(true);
              }}
            />
            <Pagination
              page={page}
              pageSize={agenda.pageSize}
              total={agenda.total}
              disabled={locked}
              label="agendamentos"
              onPage={(next) => {
                setPage(next);
                setDetailId(null);
              }}
            />
          </>
        )}

        {agenda && view === 'list' && (
          <AgendaList
            agenda={agenda}
            locked={locked}
            page={page}
            filtered={filtered}
            onPage={(next) => {
              setPage(next);
              setDetailId(null);
            }}
            onOpenDetail={openDetail}
          />
        )}
      </div>

      {resizeDraft && (
        <div
          role="status"
          className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+24px)] left-1/2 z-40 flex w-[min(560px,calc(100%-32px))] -translate-x-1/2 flex-wrap items-center gap-3 rounded-2xl bg-foreground px-5 py-3 text-sm text-white shadow-lg"
        >
          <span className="min-w-0 flex-1">
            <strong>{customerName(resizeDraft.item)}</strong>: {resizeDraft.item.localTime}–
            {localClock(resizeDraft.item.endAt, agenda?.timezone ?? 'UTC')} →{' '}
            <strong>
              {resizeDraft.item.localTime}–
              {endTime(resizeDraft.item.localTime, resizeDraft.durationMinutes)}
            </strong>{' '}
            ({resizeDraft.durationMinutes} min)
          </span>
          <Button
            type="button"
            variant="ghost"
            className="min-h-9! rounded-full! border-0! bg-transparent! px-4! text-white! hover:bg-white/10!"
            disabled={busy}
            onClick={() => setResizeDraft(null)}
          >
            Desfazer
          </Button>
          <Button
            type="button"
            className="min-h-9! rounded-full! border-0! bg-white! px-4! font-semibold! text-foreground! hover:bg-white/90!"
            disabled={busy}
            onClick={() => void confirmResize()}
          >
            {busy ? 'Salvando…' : 'Confirmar'}
          </Button>
        </div>
      )}

      {manualOpen && (
        <PanelDialog
          title="Novo agendamento"
          subtitle="Reserva feita pelo gestor para cliente com conta ou de balcão."
          locked={manualLocked}
          onClose={() => setManualOpen(false)}
        >
          <ManualAppointment
            managerId={managerId}
            initialSelection={initialSelection}
            onLocked={setManualLocked}
            onCancel={() => setManualOpen(false)}
            onCreated={(reservation) => {
              setManualOpen(false);
              setManualLocked(false);
              setProfessionalId('');
              setStatus('');
              selectDate(reservation.localDate);
              toast.success('Agendamento manual confirmado.');
              setDetailId(reservation.id);
              void queryClient.invalidateQueries({ queryKey: ['agenda'] });
            }}
          />
        </PanelDialog>
      )}

      {detailId && (
        <AppointmentDetail
          detail={detailQuery.data ?? null}
          detailPending={detailQuery.isPending}
          onRefreshDetail={() => void detailQuery.refetch()}
          locked={locked}
          busy={busy}
          error={detailError}
          uncertain={uncertain}
          onClose={() => setDetailId(null)}
          onRecover={() => pending.current && void run(pending.current)}
          onSubmitAction={submitAction}
        />
      )}
    </div>
  );
}
