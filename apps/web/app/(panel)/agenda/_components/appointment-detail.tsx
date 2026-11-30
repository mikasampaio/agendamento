'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import {
  CalendarClock,
  CircleCheck,
  CircleX,
  History,
  RefreshCw,
  TriangleAlert,
  UserX,
} from 'lucide-react';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { TextareaField, TextField } from '../../../../components/form/form-field';
import { Button } from '../../../../components/ui/button';
import { localClock, longDate, STATUS_NAMES, WARNING_NAMES } from '../../../../lib/agenda';
import type { ManagementAppointment } from '../../../../lib/appointments';
import { money } from '../../../../lib/catalog';
import { useAppointmentSlots } from '../../../../lib/hooks/use-appointment-slots';
import { formatPhone } from '../../../../lib/phone';
import { cn } from '../../../../lib/utils';
import { ErrorBanner } from '../../../_components/feedback';
import { PanelDialog } from '../../../_components/panel-dialog';
import { StatusBadge } from '../../../_components/panel-ui';

export type AppointmentAction =
  | { kind: 'cancel'; reason: string }
  | { kind: 'reschedule'; reason: string; startAt: string }
  | { kind: 'finish'; outcome: 'COMPLETED' | 'NO_SHOW'; reason: string };

type Mode = 'cancel' | 'reschedule' | 'COMPLETED' | 'NO_SHOW';

const eventNames = {
  CREATED: 'Agendamento criado',
  CANCELLED: 'Cancelado',
  RESCHEDULED: 'Reagendado',
  COMPLETED: 'Concluído',
  NO_SHOW: 'Não compareceu',
  DURATION_CHANGED: 'Duração alterada',
} as const;

const modeTitles: Record<Mode, string> = {
  cancel: 'Cancelar agendamento',
  reschedule: 'Reagendar',
  COMPLETED: 'Marcar como concluído',
  NO_SHOW: 'Marcar não comparecimento',
};

export function AppointmentDetail({
  detail,
  detailPending,
  onRefreshDetail,
  locked,
  busy,
  error,
  uncertain,
  onClose,
  onRecover,
  onSubmitAction,
}: {
  detail: ManagementAppointment | null;
  detailPending: boolean;
  onRefreshDetail: () => void;
  locked: boolean;
  busy: boolean;
  error: string;
  uncertain: boolean;
  onClose: () => void;
  onRecover: () => void;
  /** Resolve `true` quando a alteração foi confirmada pela API. */
  onSubmitAction: (action: AppointmentAction) => Promise<boolean>;
}) {
  const [mode, setMode] = useState<Mode | null>(null);

  const formatInstant = (value: string) =>
    new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: detail?.timezone,
    }).format(new Date(value));

  return (
    <PanelDialog
      title="Detalhes do agendamento"
      subtitle={detail ? `${longDate(detail.localDate)} · fuso ${detail.timezone}` : undefined}
      locked={locked}
      onClose={onClose}
    >
      <div className="grid gap-5">
        <ErrorBanner error={error} />

        {uncertain && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#fedf89] bg-[#fffaeb] px-4 py-3 text-sm"
          >
            <span>Resultado incerto. Mantenha esta página aberta e recupere a tentativa.</span>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              disabled={busy}
              onClick={onRecover}
            >
              Recuperar alteração
            </Button>
          </div>
        )}

        {detailPending && (
          <p role="status" className="text-muted-foreground">
            Carregando detalhes…
          </p>
        )}

        {detail && (
          <>
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div className="grid gap-0.5">
                <p className="text-lg leading-7 font-semibold">
                  {detail.client?.name ?? detail.walkInContact?.name ?? 'Balcão'}
                </p>
                <p className="text-sm text-muted-foreground">
                  {detail.client
                    ? `${formatPhone(detail.client.phone)} · ${detail.client.email}`
                    : `${detail.walkInContact?.phone ? formatPhone(detail.walkInContact.phone) : 'Sem telefone'} · cliente de balcão, sem conta`}
                </p>
              </div>
              <StatusBadge status={detail.status} />
            </header>

            <dl className="grid gap-4 rounded-xl border p-4 sm:grid-cols-2">
              <Info label="Serviço">
                {detail.service.name}
                <small>{detail.service.durationMinutes} minutos</small>
              </Info>
              <Info label="Valor">
                {detail.service.discountCents > 0 ? (
                  <>
                    <span className="mr-2 text-sm text-muted-foreground line-through">
                      {money(detail.service.listPriceCents)}
                    </span>
                    <span className="text-[#146c43]">{money(detail.service.priceCents)}</span>
                    <small>Promoção aplicada na confirmação</small>
                  </>
                ) : (
                  money(detail.service.priceCents)
                )}
              </Info>
              <Info label="Profissional">{detail.professional.name}</Info>
              <Info label="Horário">
                {detail.localTime}–{localClock(detail.endAt, detail.timezone)}
              </Info>
            </dl>

            {detail.catalogWarnings.length > 0 && (
              <p
                role="alert"
                className="flex gap-2 rounded-xl border border-[#fedf89] bg-[#fffaeb] px-4 py-3 text-sm"
              >
                <TriangleAlert
                  className="mt-0.5 size-4 flex-none text-[#b54708]"
                  aria-hidden="true"
                />
                {detail.catalogWarnings.map((warning) => WARNING_NAMES[warning]).join(' e ')}. A
                reserva e o horário continuam valendo.
              </p>
            )}

            {detail.status === 'CONFIRMED' && !mode && (
              <Actions detail={detail} locked={locked} onMode={setMode} />
            )}

            {detail.status === 'CONFIRMED' && mode && (
              <ActionForm
                key={mode}
                detail={detail}
                mode={mode}
                locked={locked}
                onCancel={() => setMode(null)}
                onSubmit={async (action) => {
                  if (await onSubmitAction(action)) setMode(null);
                }}
              />
            )}

            {detail.status !== 'CONFIRMED' && (
              <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
                Atendimento encerrado ({STATUS_NAMES[detail.status].toLowerCase()}). Não aceita
                novas alterações.
              </p>
            )}

            <details className="group rounded-xl border">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-semibold">
                <History className="size-4 text-muted-foreground" aria-hidden="true" />
                Histórico ({detail.events.length})
              </summary>
              <ol className="grid gap-3 border-t px-4 py-3">
                {detail.events.map((event) => (
                  <li key={event.id} className="grid gap-0.5 text-sm">
                    <p className="font-semibold">
                      {eventNames[event.type]}{' '}
                      <span className="font-normal text-muted-foreground">
                        · {formatInstant(event.createdAt)} · {event.actorUser.name} (
                        {event.actorUser.role === 'CLIENT'
                          ? 'cliente'
                          : event.actorUser.role === 'OWNER'
                            ? 'dono'
                            : 'gestor'}
                        )
                      </span>
                    </p>
                    {event.previousStatus && event.newStatus && (
                      <p className="text-muted-foreground">
                        {STATUS_NAMES[event.previousStatus]} → {STATUS_NAMES[event.newStatus]}
                      </p>
                    )}
                    {event.type === 'DURATION_CHANGED' && event.previousEndAt && event.newEndAt ? (
                      <p className="text-muted-foreground">
                        Término: {localClock(event.previousEndAt, detail.timezone)} →{' '}
                        {localClock(event.newEndAt, detail.timezone)}
                      </p>
                    ) : (
                      event.previousStartAt &&
                      event.newStartAt && (
                        <p className="text-muted-foreground">
                          {formatInstant(event.previousStartAt)} → {formatInstant(event.newStartAt)}
                        </p>
                      )
                    )}
                    {event.reason && <p>Motivo: {event.reason}</p>}
                  </li>
                ))}
              </ol>
            </details>

            <div className="flex justify-end">
              <Button
                type="button"
                variant="ghost"
                className="rounded-full text-muted-foreground"
                disabled={locked}
                onClick={onRefreshDetail}
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                Atualizar detalhes
              </Button>
            </div>
          </>
        )}
      </div>
    </PanelDialog>
  );
}

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="grid font-semibold [&_small]:text-sm [&_small]:font-normal [&_small]:text-muted-foreground">
        {children}
      </dd>
    </div>
  );
}

/** Ações permitidas pela API agora (antes do início: cancelar/reagendar; após: encerrar). */
function Actions({
  detail,
  locked,
  onMode,
}: {
  detail: ManagementAppointment;
  locked: boolean;
  onMode: (mode: Mode) => void;
}) {
  const { allowedActions } = detail;
  const pill = 'rounded-full';

  if (!allowedActions.cancel && !allowedActions.reschedule && !allowedActions.finish)
    return (
      <p className="rounded-xl bg-muted px-4 py-3 text-sm text-muted-foreground">
        Nenhuma ação disponível neste momento.
      </p>
    );

  return (
    <div className="grid gap-3">
      <p className="text-sm text-muted-foreground">
        {allowedActions.finish
          ? 'O atendimento já começou: registre como foi.'
          : 'Antes do início é possível reagendar ou cancelar, sempre com motivo.'}
      </p>
      <div className="flex flex-wrap gap-2">
        {allowedActions.finish && (
          <>
            <Button
              type="button"
              className={pill}
              disabled={locked}
              onClick={() => onMode('COMPLETED')}
            >
              <CircleCheck className="size-4" aria-hidden="true" />
              Concluído
            </Button>
            <Button
              type="button"
              variant="outline"
              className={pill}
              disabled={locked}
              onClick={() => onMode('NO_SHOW')}
            >
              <UserX className="size-4" aria-hidden="true" />
              Não compareceu
            </Button>
          </>
        )}
        {allowedActions.reschedule && (
          <Button
            type="button"
            variant="outline"
            className={pill}
            disabled={locked}
            onClick={() => onMode('reschedule')}
          >
            <CalendarClock className="size-4" aria-hidden="true" />
            Reagendar
          </Button>
        )}
        {allowedActions.cancel && (
          <Button
            type="button"
            variant="outline"
            className={cn(
              pill,
              'border-[#f3b4ae] text-destructive hover:bg-[#fff0f0] hover:text-destructive',
            )}
            disabled={locked}
            onClick={() => onMode('cancel')}
          >
            <CircleX className="size-4" aria-hidden="true" />
            Cancelar agendamento
          </Button>
        )}
      </div>
    </div>
  );
}

const actionSchema = (mode: Mode) =>
  z
    .object({
      reason: z.string().trim().max(500, 'Use no máximo 500 caracteres.'),
      newDate: z.string(),
      startAt: z.string(),
    })
    .superRefine((data, context) => {
      if ((mode === 'cancel' || mode === 'reschedule') && !data.reason)
        context.addIssue({ code: 'custom', path: ['reason'], message: 'Informe o motivo.' });

      if (mode === 'reschedule' && !data.startAt)
        context.addIssue({ code: 'custom', path: ['startAt'], message: 'Escolha o novo horário.' });
    });

type ActionValues = z.infer<ReturnType<typeof actionSchema>>;

function ActionForm({
  detail,
  mode,
  locked,
  onCancel,
  onSubmit,
}: {
  detail: ManagementAppointment;
  mode: Mode;
  locked: boolean;
  onCancel: () => void;
  onSubmit: (action: AppointmentAction) => Promise<void>;
}) {
  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isDirty },
  } = useForm<ActionValues>({
    resolver: zodResolver(actionSchema(mode)),
    defaultValues: { reason: '', newDate: '', startAt: '' },
  });

  const [newDate, startAt] = useWatch({ control, name: ['newDate', 'startAt'] });
  const slots = useAppointmentSlots(mode === 'reschedule' ? detail.id : null, newDate);
  const chosen = slots.data?.slots.find((slot) => slot.startAt === startAt);

  function submit(values: ActionValues) {
    const reason = values.reason.trim();

    if (mode === 'cancel') return onSubmit({ kind: 'cancel', reason });

    if (mode === 'reschedule')
      return onSubmit({ kind: 'reschedule', reason, startAt: values.startAt });

    return onSubmit({ kind: 'finish', outcome: mode, reason });
  }

  const destructive = mode === 'cancel';

  return (
    <form
      noValidate
      data-dirty={isDirty}
      className="grid gap-5 rounded-xl border bg-[#faf8f3] p-4"
      onSubmit={(event) => void handleSubmit(submit)(event)}
    >
      <h3 className="font-semibold">{modeTitles[mode]}</h3>

      <fieldset className="grid min-w-0 gap-5" disabled={locked}>
        {mode === 'reschedule' && (
          <>
            <TextField
              label="Nova data"
              required
              type="date"
              helper={`No fuso ${detail.timezone}.`}
              {...register('newDate', {
                onChange: () => setValue('startAt', '', { shouldValidate: false }),
              })}
            />

            {newDate && (
              <div className="grid gap-2">
                <span className="font-semibold">Novo horário</span>
                {slots.isFetching && (
                  <p role="status" className="text-sm text-muted-foreground">
                    Buscando horários…
                  </p>
                )}
                {slots.isError && <ErrorBanner error={slots.error.message} />}
                {slots.data && !slots.data.slots.length && (
                  <p className="text-sm text-muted-foreground">
                    Nenhum horário disponível nesta data.
                  </p>
                )}
                {slots.data && slots.data.slots.length > 0 && (
                  <SlotPicker
                    slots={slots.data.slots}
                    value={startAt}
                    onChange={(value) =>
                      setValue('startAt', value, { shouldValidate: true, shouldDirty: true })
                    }
                  />
                )}
                {errors.startAt && (
                  <p className="text-sm text-destructive">{errors.startAt.message}</p>
                )}
              </div>
            )}

            {chosen && (
              <p className="rounded-lg bg-white px-3 py-2 text-sm">
                De {detail.localDate} às {detail.localTime} para {newDate} às {chosen.localTime}.
                Duração ({detail.service.durationMinutes} min) e valor (
                {money(detail.service.priceCents)}) são mantidos.
              </p>
            )}
          </>
        )}

        <TextareaField
          label={mode === 'cancel' || mode === 'reschedule' ? 'Motivo' : 'Observação'}
          required={mode === 'cancel' || mode === 'reschedule'}
          maxLength={500}
          placeholder={
            mode === 'cancel'
              ? 'Ex.: cliente pediu para cancelar por telefone'
              : mode === 'reschedule'
                ? 'Ex.: cliente pediu outro horário'
                : 'Opcional'
          }
          error={errors.reason?.message}
          {...register('reason')}
        />

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" className="rounded-full" onClick={onCancel}>
            Voltar
          </Button>
          <Button
            type="submit"
            variant={destructive ? 'destructive' : 'default'}
            className="rounded-full"
          >
            {locked ? 'Processando…' : `Confirmar: ${modeTitles[mode].toLowerCase()}`}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

/** Horários em chips; um único valor selecionado (radio nativo, acessível por teclado). */
export function SlotPicker({
  slots,
  value,
  onChange,
}: {
  slots: { startAt: string; localTime: string }[];
  value: string;
  onChange: (startAt: string) => void;
}) {
  return (
    <fieldset className="flex flex-wrap gap-2">
      <legend className="sr-only">Horários disponíveis</legend>
      {slots.map((slot) => (
        <label
          key={slot.startAt}
          className="cursor-pointer rounded-full border border-input bg-white px-3.5 py-1.5 text-sm font-semibold tabular-nums transition-colors hover:border-primary has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/20"
        >
          <input
            type="radio"
            name="slot"
            value={slot.startAt}
            checked={value === slot.startAt}
            onChange={() => onChange(slot.startAt)}
            className="sr-only"
          />
          {slot.localTime}
        </label>
      ))}
    </fieldset>
  );
}
