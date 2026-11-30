'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { TextareaField, TextField } from '../../../../components/form/form-field';
import { Button } from '../../../../components/ui/button';
import { NativeSelect } from '../../../../components/ui/native-select';
import { isSessionError } from '../../../../lib/api';
import { PAYMENT_METHODS, type PaymentMethod } from '../../../../lib/clients';
import { centsFromInput, formatCents } from '../../../../lib/currency';
import {
  useClient,
  useCreatePayment,
  useDeletePayment,
  useUpdateClient,
} from '../../../../lib/hooks/use-clients';
import { useSession } from '../../_components/user-context';

export type ClientPanelMode = 'edit' | 'payments' | 'history';

const clientSchema = z.object({
  name: z.string().trim().min(2, 'Informe pelo menos 2 caracteres.').max(100),
  email: z.string().trim().email('E-mail inválido.').max(254),
  phone: z
    .string()
    .trim()
    .min(8, 'Telefone inválido.')
    .max(25)
    .regex(/^\+?[0-9 ()-]+$/, 'Telefone inválido.')
    .refine((value) => {
      const digits = value.replace(/\D/g, '').length;
      return digits >= 8 && digits <= 15;
    }, 'Telefone inválido.'),
  birthDate: z.string(),
  notes: z.string().max(2000),
});

type ClientValues = z.infer<typeof clientSchema>;

/** "2026-11-29" → "29/11/2026" (data civil, sem o fuso do navegador). */
const civilDate = (date: string) =>
  new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  );

const today = () => new Date().toISOString().slice(0, 10);

/** Conteúdo de uma ação do cliente (editar, pagamentos ou histórico) em diálogo próprio. */
export function ClientPanel({
  id,
  mode,
  onToast,
}: {
  id: string;
  mode: ClientPanelMode;
  onToast: (busy: boolean) => void;
}) {
  const { onSessionExpired } = useSession();

  const query = useClient(id);
  const update = useUpdateClient(id);
  const addPayment = useCreatePayment(id);
  const removePayment = useDeletePayment(id);

  const [amount, setAmount] = useState(0);
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [paidOn, setPaidOn] = useState(today());
  const [note, setNote] = useState('');

  const busy = update.isPending || addPayment.isPending || removePayment.isPending;

  const client = query.data;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ClientValues>({
    resolver: zodResolver(clientSchema),
    values: client
      ? {
          name: client.name,
          email: client.email,
          phone: client.phone,
          birthDate: client.birthDate ?? '',
          notes: client.notes ?? '',
        }
      : undefined,
  });

  function fail(cause: unknown, fallback: string) {
    if (isSessionError(cause)) onSessionExpired();
    else toast.error(cause instanceof Error ? cause.message : fallback);
  }

  function save(values: ClientValues) {
    if (busy) return;

    onToast(true);
    update.mutate(
      {
        name: values.name,
        email: values.email,
        phone: values.phone,
        birthDate: values.birthDate || null,
        notes: values.notes.trim() || null,
      },
      {
        onSuccess: () => {
          toast.success('Cliente atualizado.');
          reset(values);
        },
        onError: (cause) => fail(cause, 'Não foi possível salvar.'),
        onSettled: () => onToast(false),
      },
    );
  }

  function submitPayment() {
    if (busy || amount <= 0 || !paidOn) return;

    onToast(true);
    addPayment.mutate(
      { amountCents: amount, method, paidOn, note: note.trim() || undefined },
      {
        onSuccess: () => {
          toast.success('Pagamento registrado.');
          setAmount(0);
          setNote('');
          setPaidOn(today());
        },
        onError: (cause) => fail(cause, 'Não foi possível registrar.'),
        onSettled: () => onToast(false),
      },
    );
  }

  function deletePayment(paymentId: string) {
    if (busy) return;

    onToast(true);
    removePayment.mutate(paymentId, {
      onSuccess: () => toast.success('Pagamento removido.'),
      onError: (cause) => fail(cause, 'Não foi possível remover.'),
      onSettled: () => onToast(false),
    });
  }

  if (query.isPending) {
    return (
      <p role="status" className="text-muted-foreground">
        Carregando cliente…
      </p>
    );
  }

  if (!client) {
    return <p className="error-notice">Não foi possível carregar o cliente.</p>;
  }

  if (mode === 'edit') {
    return (
      <form
        noValidate
        data-dirty={isDirty}
        className="grid gap-6 text-base leading-6"
        onSubmit={(event) => void handleSubmit(save)(event)}
      >
        <fieldset className="grid min-w-0 gap-6 sm:grid-cols-2" disabled={busy}>
          <TextField label="Nome" required error={errors.name?.message} {...register('name')} />
          <TextField
            label="E-mail"
            required
            type="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <TextField
            label="Telefone"
            required
            inputMode="tel"
            error={errors.phone?.message}
            {...register('phone')}
          />
          <TextField
            label="Data de nascimento"
            type="date"
            error={errors.birthDate?.message}
            {...register('birthDate')}
          />
          <div className="sm:col-span-2">
            <TextareaField
              label="Anotações"
              helper="Visível só para a gestão."
              rows={3}
              error={errors.notes?.message}
              {...register('notes')}
            />
          </div>
        </fieldset>

        <div className="form-actions">
          <Button className="primary-action" type="submit" disabled={busy || !isDirty}>
            {update.isPending ? 'Salvando…' : 'Salvar alterações'}
          </Button>
        </div>
      </form>
    );
  }

  if (mode === 'payments') {
    return (
      <div className="grid gap-4 text-base leading-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Registrar pagamento</h3>
          <span className="text-sm text-muted-foreground">
            Total pago: {formatCents(client.totals.paidTotalCents)}
          </span>
        </div>

        <div className="grid gap-3 rounded-xl border bg-white p-4">
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
            <label className="grid gap-1 text-sm">
              <span className="font-medium">Valor</span>
              <input
                inputMode="numeric"
                value={amount ? formatCents(amount) : ''}
                onChange={(event) => setAmount(centsFromInput(event.target.value))}
                placeholder="R$ 0,00"
                className="h-11 rounded-md border bg-white px-3"
                aria-label="Valor do pagamento"
              />
            </label>
            <label className="grid gap-1 text-sm" htmlFor="payment-method">
              <span className="font-medium">Forma</span>
              <NativeSelect
                id="payment-method"
                value={method}
                onChange={(event) => setMethod(event.target.value as PaymentMethod)}
              >
                {Object.entries(PAYMENT_METHODS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <label className="grid gap-1 text-sm">
              <span className="font-medium">Data</span>
              <input
                type="date"
                value={paidOn}
                onChange={(event) => setPaidOn(event.target.value)}
                className="h-11 rounded-md border bg-white px-3"
                aria-label="Data do pagamento"
              />
            </label>
            <Button
              type="button"
              className="primary-action h-11"
              disabled={busy || amount <= 0 || !paidOn}
              onClick={submitPayment}
            >
              Registrar
            </Button>
          </div>

          <TextField
            label="Observação (opcional)"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={500}
          />
        </div>

        {client.payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum pagamento registrado.</p>
        ) : (
          <ul className="grid gap-2">
            {client.payments.map((payment) => (
              <li
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
              >
                <span className="font-semibold">{formatCents(payment.amountCents)}</span>
                <span className="text-sm text-muted-foreground">
                  {PAYMENT_METHODS[payment.method]}
                </span>
                <span className="text-sm text-muted-foreground">{civilDate(payment.paidOn)}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                  {payment.note}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  className="icon-button text-destructive"
                  disabled={busy}
                  aria-label="Remover pagamento"
                  onClick={() => deletePayment(payment.id)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-4 text-base leading-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Atendimentos concluídos</h3>
        <span className="text-sm text-muted-foreground">
          {client.totals.completedCount} · {formatCents(client.totals.completedTotalCents)}
        </span>
      </div>

      {client.completedAppointments.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nenhum atendimento concluído.</p>
      ) : (
        <ul className="grid gap-2">
          {client.completedAppointments.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
            >
              <span className="text-sm text-muted-foreground">{civilDate(item.date)}</span>
              <span className="min-w-0 flex-1 truncate">{item.serviceName}</span>
              <span className="text-sm text-muted-foreground">{item.unitName}</span>
              <span className="font-semibold">{formatCents(item.priceCents)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
