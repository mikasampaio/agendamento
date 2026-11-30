'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { Check, ChevronsUpDown, Search, UserRound } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import {
  FormField,
  fieldControlClass,
  SelectField,
  TextField,
} from '../../../../components/form/form-field';
import { Pagination } from '../../../../components/pagination';
import { PhoneInput } from '../../../../components/phone-input';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '../../../../components/ui/popover';
import { shortDate } from '../../../../lib/agenda';
import { ApiError, isSessionError } from '../../../../lib/api';
import {
  appointmentRequest,
  type ClientOption,
  type ManagementAppointment,
} from '../../../../lib/appointments';
import { money } from '../../../../lib/catalog';
import { useBookingSlots } from '../../../../lib/hooks/use-booking-slots';
import { useCatalog } from '../../../../lib/hooks/use-catalog';
import { useClientSearch } from '../../../../lib/hooks/use-client-search';
import { usePolicy } from '../../../../lib/hooks/use-policy';
import { formatPhone, isCompletePhone, phoneDigits } from '../../../../lib/phone';
import { cn } from '../../../../lib/utils';
import { ErrorBanner } from '../../../_components/feedback';
import { useSession } from '../../_components/user-context';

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

type Attempt = { body: ManualBody; key: string };

/**
 * Tentativa cuja resposta não chegou (timeout/5xx). Fica em memória por gestor até ser recuperada
 * com a MESMA chave de idempotência; nunca se cria outra chave para o mesmo pedido.
 */
const pendingCreations = new Map<string, Attempt>();

export const hasPendingManualCreation = (managerId: string) => pendingCreations.has(managerId);

const clientShape = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string(),
});

const manualSchema = z
  .object({
    kind: z.enum(['REGISTERED', 'WALK_IN']),
    client: clientShape.nullable(),
    walkInName: z.string(),
    walkInPhone: z.string(),
    serviceId: z.string().min(1, 'Selecione o serviço.'),
    professionalId: z.string().min(1, 'Selecione o profissional.'),
    date: z.string().min(1, 'Informe a data.'),
    startAt: z.string().min(1, 'Escolha um horário.'),
  })
  .superRefine((data, context) => {
    if (data.kind === 'REGISTERED' && !data.client)
      context.addIssue({
        code: 'custom',
        path: ['client'],
        message: 'Selecione a conta do cliente.',
      });

    if (data.kind === 'WALK_IN' && data.walkInName.trim().length < 2)
      context.addIssue({
        code: 'custom',
        path: ['walkInName'],
        message: 'Informe o nome do cliente.',
      });

    if (data.kind === 'WALK_IN' && !isCompletePhone(data.walkInPhone))
      context.addIssue({
        code: 'custom',
        path: ['walkInPhone'],
        message: 'Informe DDD e número completos.',
      });
  });

type ManualValues = z.infer<typeof manualSchema>;

export function ManualAppointment({
  managerId,
  initialSelection,
  onCreated,
  onLocked,
  onCancel,
}: {
  managerId: string;
  initialSelection?: { professionalId: string; date: string; localTime: string };
  onCreated: (appointment: ManagementAppointment) => void;
  onLocked: (locked: boolean) => void;
  onCancel: () => void;
}) {
  const { onSessionExpired } = useSession();
  const catalog = useCatalog();
  const policy = usePolicy();
  const pending = useRef<Attempt | null>(pendingCreations.get(managerId) ?? null);
  const [uncertain, setUncertain] = useState(pendingCreations.has(managerId));

  const services = (catalog.data?.services ?? []).filter(({ active }) => active);
  const professionals = (catalog.data?.professionals ?? []).filter(({ active }) => active);

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isDirty },
  } = useForm<ManualValues>({
    resolver: zodResolver(manualSchema),
    defaultValues: {
      kind: 'REGISTERED',
      client: null,
      walkInName: '',
      walkInPhone: '',
      serviceId: '',
      professionalId: initialSelection?.professionalId ?? '',
      date: initialSelection?.date ?? '',
      startAt: '',
    },
  });

  const [kind, client, serviceId, professionalId, date, startAt] = useWatch({
    control,
    name: ['kind', 'client', 'serviceId', 'professionalId', 'date', 'startAt'],
  });

  const service = services.find(({ id }) => id === serviceId);
  const professional = professionals.find(({ id }) => id === professionalId);
  const qualified = professionals.filter(({ serviceIds }) => serviceIds.includes(serviceId));
  const slots = useBookingSlots(serviceId, professionalId, date);
  const chosen = slots.data?.slots.find((slot) => slot.startAt === startAt);
  const ready = Boolean(serviceId && professionalId && date);
  const available = ready ? (slots.data?.slots ?? []) : [];
  const slotGroups = (
    [
      ['SCHEDULE', 'Expediente'],
      ['USUAL', 'Horário habitual (dia de folga)'],
      ['EXTRA', 'Fora do expediente (encaixe)'],
    ] as const
  ).map(([kind, label]) => ({
    label,
    options: available
      .filter((slot) => slot.kind === kind)
      .map((slot) => ({ value: slot.startAt, label: slot.localTime })),
  }));
  const slotOptions = available;
  const slotPlaceholder = !ready
    ? 'Escolha serviço, profissional e data'
    : slots.isFetching
      ? 'Buscando horários…'
      : slotOptions.length
        ? 'Selecione o horário'
        : 'Nenhum horário disponível nesta data';
  const slotHelper =
    chosen && chosen.kind !== 'SCHEDULE'
      ? 'Fora do expediente: será registrado como encaixe do gestor.'
      : initialSelection &&
          ready &&
          slots.data &&
          !slots.data.slots.some((slot) => slot.localTime === initialSelection.localTime)
        ? `${initialSelection.localTime} não comporta este serviço. Escolha outro horário.`
        : undefined;
  const pricing = slots.data?.pricing ?? null;

  const create = useMutation({
    mutationFn: (attempt: Attempt) =>
      appointmentRequest<ManagementAppointment>('', attempt.body, 'POST', attempt.key),
  });

  const busy = create.isPending;

  useEffect(() => {
    onLocked(busy || uncertain);
  }, [busy, uncertain, onLocked]);

  // Data padrão: hoje no fuso da unidade (vindo da API), salvo quando a grade já sugeriu uma data.
  useEffect(() => {
    if (policy.data?.today && !initialSelection?.date)
      setValue('date', policy.data.today, { shouldDirty: false });
  }, [policy.data?.today, initialSelection?.date, setValue]);

  // Horário clicado na grade: pré-seleciona quando a consulta devolver esse horário.
  const preselected = useRef(false);

  useEffect(() => {
    if (preselected.current || !initialSelection || !slots.data) return;

    preselected.current = true;

    const match = slots.data.slots.find((slot) => slot.localTime === initialSelection.localTime);

    if (match) setValue('startAt', match.startAt, { shouldDirty: true });
  }, [initialSelection, slots.data, setValue]);

  async function run(attempt: Attempt) {
    pending.current = attempt;
    pendingCreations.set(managerId, attempt);

    try {
      const created = await create.mutateAsync(attempt);

      pending.current = null;
      pendingCreations.delete(managerId);
      setUncertain(false);
      onCreated(created);
    } catch (cause) {
      if (isSessionError(cause)) onSessionExpired();

      // Erro determinístico (4xx): a reserva não foi criada; libera nova tentativa.
      if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) {
        pending.current = null;
        pendingCreations.delete(managerId);
        setUncertain(false);
      } else setUncertain(true);
    }
  }

  function confirm(values: ManualValues) {
    if (pending.current || !service) return;

    return run({
      key: crypto.randomUUID(),
      body: {
        serviceId: values.serviceId,
        professionalId: values.professionalId,
        startAt: values.startAt,
        expectedServiceName: service.name,
        // Preço da data escolhida (promoção incluída), calculado pela API junto dos horários.
        expectedPriceCents: pricing?.priceCents ?? service.priceCents,
        expectedDurationMinutes: service.durationMinutes,
        customer:
          values.kind === 'REGISTERED' && values.client
            ? { kind: 'REGISTERED', clientId: values.client.id }
            : {
                kind: 'WALK_IN',
                name: values.walkInName.trim(),
                phone: phoneDigits(values.walkInPhone),
              },
      },
    });
  }

  const error =
    create.error && !isSessionError(create.error)
      ? create.error instanceof Error
        ? create.error.message
        : 'Não foi possível criar o agendamento.'
      : '';

  return (
    <form
      noValidate
      data-dirty={isDirty}
      className="grid gap-6 text-base leading-6"
      onSubmit={(event) => void handleSubmit(confirm)(event)}
    >
      {uncertain && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#fedf89] bg-[#fffaeb] px-4 py-3 text-sm"
        >
          <span>
            A resposta não chegou. Recupere esta tentativa antes de criar outra, para não duplicar.
          </span>
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            disabled={busy}
            onClick={() => pending.current && void run(pending.current)}
          >
            {busy ? 'Recuperando…' : 'Recuperar tentativa'}
          </Button>
        </div>
      )}

      <ErrorBanner error={error} />

      {catalog.isPending && (
        <p role="status" className="text-muted-foreground">
          Carregando catálogo…
        </p>
      )}

      <fieldset className="grid min-w-0 gap-6" disabled={busy || uncertain || catalog.isPending}>
        <Section title="Cliente">
          <fieldset className="grid grid-cols-2 gap-2">
            <legend className="sr-only">Tipo de cliente</legend>
            {(
              [
                ['REGISTERED', 'Cliente com conta'],
                ['WALK_IN', 'Cliente de balcão'],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className="flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-input bg-white px-4 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground has-[:checked]:border-primary has-[:checked]:bg-accent has-[:checked]:text-accent-foreground has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/15"
              >
                <input type="radio" value={value} className="sr-only" {...register('kind')} />
                {label}
              </label>
            ))}
          </fieldset>

          {kind === 'REGISTERED' ? (
            <Controller
              control={control}
              name="client"
              render={({ field }) => (
                <ClientPicker
                  value={field.value}
                  onChange={(value) => field.onChange(value)}
                  error={errors.client?.message}
                />
              )}
            />
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                label="Nome"
                required
                maxLength={100}
                autoComplete="off"
                error={errors.walkInName?.message}
                {...register('walkInName')}
              />
              <Controller
                control={control}
                name="walkInPhone"
                render={({ field }) => (
                  <FormField label="Telefone" required error={errors.walkInPhone?.message}>
                    {(controlProps) => (
                      <PhoneInput
                        {...controlProps}
                        ref={field.ref}
                        name={field.name}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        className={fieldControlClass}
                      />
                    )}
                  </FormField>
                )}
              />
              <p className="text-sm text-muted-foreground sm:col-span-2">
                O contato fica só nesta reserva; não cria nem vincula conta.
              </p>
            </div>
          )}
        </Section>

        <Section title="Serviço e horário">
          {!catalog.isPending && !services.length && (
            <p className="text-sm text-muted-foreground">
              Nenhum serviço ativo. Cadastre ou reative um serviço primeiro.
            </p>
          )}

          <SelectField
            label="Serviço"
            required
            placeholder="Selecione o serviço"
            options={services.map((item) => ({
              value: item.id,
              label: `${item.name} · ${money(item.priceCents)} · ${item.durationMinutes} min`,
            }))}
            error={errors.serviceId?.message}
            {...register('serviceId', {
              onChange: (event) => {
                const nextService = event.target.value as string;
                const keep = professionals.some(
                  (item) => item.id === professionalId && item.serviceIds.includes(nextService),
                );

                if (!keep) setValue('professionalId', '');
                setValue('startAt', '');
              },
            })}
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <SelectField
              label="Profissional"
              required
              placeholder={serviceId ? 'Selecione' : 'Escolha o serviço antes'}
              disabled={!serviceId}
              options={qualified.map((item) => ({ value: item.id, label: item.name }))}
              error={errors.professionalId?.message}
              {...register('professionalId', { onChange: () => setValue('startAt', '') })}
            />
            <TextField
              label="Data"
              required
              type="date"
              min={policy.data?.today}
              max={policy.data?.maximumDate}
              error={errors.date?.message}
              {...register('date', { onChange: () => setValue('startAt', '') })}
            />
          </div>

          <SelectField
            label="Horário"
            required
            placeholder={slotPlaceholder}
            disabled={!ready || slots.isFetching}
            groups={slotGroups}
            helper={slotHelper}
            error={errors.startAt?.message ?? (slots.isError ? slots.error.message : undefined)}
            {...register('startAt')}
          />
        </Section>

        {service && chosen && (
          <div className="grid gap-1 rounded-xl border bg-[#faf8f3] p-4">
            <p className="font-semibold">Resumo</p>
            <p className="text-sm">
              {kind === 'REGISTERED'
                ? (client?.name ?? 'Cliente não selecionado')
                : 'Cliente de balcão'}{' '}
              · {service.name} com {professional?.name} · {shortDate(date)} às {chosen.localTime} (
              {slots.data?.timezone}) · {service.durationMinutes} min
            </p>
            <p className="text-sm">
              Valor:{' '}
              {pricing && pricing.discountCents > 0 ? (
                <>
                  <span className="text-muted-foreground line-through">
                    {money(pricing.listPriceCents)}
                  </span>{' '}
                  <strong className="text-[#146c43]">{money(pricing.priceCents)}</strong> (promoção
                  nesta data)
                </>
              ) : (
                <strong>{money(pricing?.priceCents ?? service.priceCents)}</strong>
              )}
            </p>
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" className="rounded-full" onClick={onCancel}>
            Cancelar
          </Button>
          <Button type="submit" className="rounded-full">
            {busy ? 'Confirmando…' : 'Confirmar agendamento'}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid min-w-0 gap-4">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  );
}

/** Busca de contas CLIENT (gestor). Resultado vira cartão selecionável; nunca cria conta. */
function ClientPicker({
  value,
  onChange,
  error,
}: {
  value: ClientOption | null;
  onChange: (client: ClientOption | null) => void;
  error?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setTerm(search);
      setPage(1);
    }, 300);

    return () => window.clearTimeout(timer);
  }, [search]);

  const clients = useClientSearch(term, page);

  function select(candidate: ClientOption) {
    onChange(candidate);
    setOpen(false);
    setSearch('');
  }

  return (
    <FormField
      label="Buscar cliente"
      required
      error={error}
      helper="Nome, e-mail ou telefone (2+ caracteres)."
    >
      {(controlProps) => (
        <div className="flex min-w-0 gap-2">
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <button
                {...controlProps}
                type="button"
                role="combobox"
                aria-expanded={open}
                className={cn(
                  fieldControlClass,
                  'flex min-w-0 flex-1 items-center justify-between gap-2 text-left',
                )}
              >
                {value ? (
                  <span className="flex min-w-0 items-center gap-2">
                    <UserRound className="size-4 flex-none text-primary" aria-hidden="true" />
                    <span className="truncate">
                      {value.name}
                      <span className="text-muted-foreground"> · {formatPhone(value.phone)}</span>
                    </span>
                  </span>
                ) : (
                  <span className="text-muted-foreground">Selecionar cliente…</span>
                )}
                <ChevronsUpDown className="size-4 flex-none opacity-60" aria-hidden="true" />
              </button>
            </PopoverTrigger>

            <PopoverContent
              className="p-0"
              style={{ width: 'var(--radix-popover-trigger-width)' }}
              onOpenAutoFocus={(event) => {
                event.preventDefault();
                (event.currentTarget as HTMLElement)
                  .querySelector<HTMLInputElement>('input')
                  ?.focus();
              }}
            >
              <div className="relative border-b p-2">
                <Search
                  className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  maxLength={100}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Nome, e-mail ou telefone"
                  aria-label="Buscar cliente"
                  className={cn(fieldControlClass, 'pl-11!')}
                />
              </div>

              <div className="max-h-72 overflow-y-auto p-1">
                {clients.isFetching && (
                  <p role="status" className="px-3 py-2 text-sm text-muted-foreground">
                    Buscando…
                  </p>
                )}
                {clients.isError && (
                  <div className="p-2">
                    <ErrorBanner error={clients.error.message} />
                  </div>
                )}

                {term.trim().length < 2 && !clients.isFetching && (
                  <p className="px-3 py-2 text-sm text-muted-foreground">
                    Digite 2+ caracteres para buscar.
                  </p>
                )}

                {clients.data && term.trim().length >= 2 && (
                  <>
                    {!clients.data.clients.length ? (
                      <p className="px-3 py-2 text-sm text-muted-foreground">
                        Nenhum cliente encontrado. Sem conta? Use “Cliente de balcão”.
                      </p>
                    ) : (
                      <ul className="grid min-w-0 gap-1" aria-label="Clientes encontrados">
                        {clients.data.clients.map((candidate) => (
                          <li key={candidate.id} className="min-w-0">
                            <button
                              type="button"
                              onClick={() => select(candidate)}
                              className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-accent"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-semibold">
                                  {candidate.name}
                                </span>
                                <span className="block truncate text-sm text-muted-foreground">
                                  {candidate.email} · {formatPhone(candidate.phone)}
                                </span>
                              </span>
                              {value?.id === candidate.id && (
                                <Check className="size-4 text-primary" aria-hidden="true" />
                              )}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="px-1 pt-1">
                      <Pagination
                        page={clients.data.page}
                        pageSize={clients.data.pageSize}
                        total={clients.data.total}
                        label="clientes"
                        onPage={setPage}
                      />
                    </div>
                  </>
                )}
              </div>
            </PopoverContent>
          </Popover>

          {value && (
            <Button
              type="button"
              variant="outline"
              className="rounded-full bg-white"
              onClick={() => onChange(null)}
            >
              Limpar
            </Button>
          )}
        </div>
      )}
    </FormField>
  );
}
