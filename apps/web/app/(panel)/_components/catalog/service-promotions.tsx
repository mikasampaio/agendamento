'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { BadgePercent, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { CurrencyInput } from '../../../../components/currency-input';
import { FormField, fieldControlClass, TextField } from '../../../../components/form/form-field';
import { AlertDialogFooter } from '../../../../components/ui/alert-dialog';
import { Button } from '../../../../components/ui/button';
import { isSessionError } from '../../../../lib/api';
import type { ManagedPromotion, Service } from '../../../../lib/catalog';
import { formatCents } from '../../../../lib/currency';
import {
  useCreatePromotion,
  useDeletePromotion,
} from '../../../../lib/hooks/use-catalog-mutations';
import {
  describeDiscount,
  describePeriod,
  promotionPrice,
  promotionStatus,
} from '../../../../lib/promotions';
import { cn } from '../../../../lib/utils';
import { PanelDialog } from '../../../_components/panel-dialog';
import { useSession } from '../user-context';

const promotionSchema = (today: string) =>
  z
    .object({
      kind: z.enum(['PERCENT', 'AMOUNT']),
      percent: z.number(),
      amountCents: z.number(),
      startDate: z.string().min(1, 'Informe o início.'),
      endDate: z.string().min(1, 'Informe o fim.'),
    })
    .superRefine((data, context) => {
      if (
        data.kind === 'PERCENT' &&
        !(Number.isInteger(data.percent) && data.percent >= 1 && data.percent <= 100)
      )
        context.addIssue({
          code: 'custom',
          path: ['percent'],
          message: 'Use um percentual de 1 a 100.',
        });

      if (data.kind === 'AMOUNT' && data.amountCents < 1)
        context.addIssue({
          code: 'custom',
          path: ['amountCents'],
          message: 'Informe o valor do desconto.',
        });

      if (data.startDate && data.endDate && data.endDate < data.startDate)
        context.addIssue({
          code: 'custom',
          path: ['endDate'],
          message: 'O fim deve ser igual ou posterior ao início.',
        });

      if (data.endDate && data.endDate < today)
        context.addIssue({ code: 'custom', path: ['endDate'], message: 'O período já terminou.' });
    });

type PromotionValues = z.infer<ReturnType<typeof promotionSchema>>;

const emptyValues: PromotionValues = {
  kind: 'PERCENT',
  percent: 10,
  amountCents: 0,
  startDate: '',
  endDate: '',
};

const statusLabel = {
  active: { text: 'Ativa', className: 'bg-[#e7f5ee] text-[#146c43]' },
  scheduled: { text: 'Agendada', className: 'bg-accent text-accent-foreground' },
  ended: { text: 'Encerrada', className: 'bg-muted text-muted-foreground' },
} as const;

/** Promoções do serviço: cada inclusão/remoção é salva na hora, separada dos dados do serviço. */
export function ServicePromotions({ service, today }: { service: Service; today: string }) {
  const { onSessionExpired } = useSession();
  const create = useCreatePromotion(service.id);
  const remove = useDeletePromotion(service.id);
  const [removing, setRemoving] = useState<ManagedPromotion | null>(null);

  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<PromotionValues>({
    resolver: zodResolver(promotionSchema(today)),
    defaultValues: emptyValues,
  });

  const [kind, percent, amountCents] = useWatch({
    control,
    name: ['kind', 'percent', 'amountCents'],
  });
  const draft =
    kind === 'PERCENT'
      ? { kind, value: Number.isFinite(percent) ? percent : 0 }
      : { kind, value: amountCents };
  const preview = promotionPrice(service.priceCents, { ...draft, startDate: '', endDate: '' });

  const promotions = service.promotions ?? [];
  const mutationError = (cause: unknown) =>
    cause && !isSessionError(cause)
      ? cause instanceof Error
        ? cause.message
        : 'Não foi possível concluir.'
      : '';

  function add(values: PromotionValues) {
    return create.mutateAsync(
      {
        kind: values.kind,
        value: values.kind === 'PERCENT' ? values.percent : values.amountCents,
        startDate: values.startDate,
        endDate: values.endDate,
      },
      {
        onSuccess: () => {
          reset(emptyValues);
          toast.success('Promoção adicionada.');
        },
        onError: (cause) => {
          if (isSessionError(cause)) onSessionExpired();
        },
      },
    );
  }

  return (
    <div className="grid gap-6 text-base leading-6">
      <p className="text-sm text-muted-foreground">
        O desconto vale para atendimentos com data dentro do período, no fuso da barbearia. Reservas
        já confirmadas mantêm o preço.
      </p>

      {promotions.length === 0 ? (
        <div className="grid place-items-center gap-2 rounded-xl border border-dashed px-6 py-8 text-center">
          <BadgePercent className="size-6 text-muted-foreground" aria-hidden="true" />
          <p className="font-semibold">Nenhuma promoção ativa ou agendada</p>
        </div>
      ) : (
        <ul className="grid gap-2" aria-label="Promoções do serviço">
          {promotions.map((promotion) => {
            const status = statusLabel[promotionStatus(promotion, today)];

            return (
              <li
                key={promotion.id}
                className="flex items-center gap-4 rounded-xl border px-4 py-3"
              >
                <div className="grid min-w-0 flex-1 gap-0.5">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {describeDiscount(promotion)}
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 text-xs font-semibold',
                        status.className,
                      )}
                    >
                      {status.text}
                    </span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {describePeriod(promotion)} ·{' '}
                    <span className="line-through">{formatCents(service.priceCents)}</span>{' '}
                    {formatCents(promotionPrice(service.priceCents, promotion))}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-10 flex-none rounded-full text-destructive hover:bg-[#fff0f0] hover:text-destructive"
                  aria-label={`Remover promoção de ${describePeriod(promotion)}`}
                  disabled={remove.isPending}
                  onClick={() => {
                    remove.reset();
                    setRemoving(promotion);
                  }}
                >
                  <Trash2 className="size-5" aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <form
        noValidate
        data-dirty={isDirty}
        className="grid gap-5 rounded-xl border bg-[#fafbfc] p-4"
        onSubmit={(event) => void handleSubmit(add)(event).catch(() => undefined)}
      >
        <h3 className="font-semibold">Nova promoção</h3>

        {mutationError(create.error) && (
          <p className="error-notice" role="alert">
            {mutationError(create.error)}
          </p>
        )}

        <fieldset className="grid min-w-0 gap-5" disabled={create.isPending}>
          <fieldset className="grid grid-cols-2 gap-2">
            <legend className="sr-only">Tipo de desconto</legend>
            {(
              [
                ['PERCENT', 'Percentual (%)'],
                ['AMOUNT', 'Valor fixo (R$)'],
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

          <div className="grid gap-5 sm:grid-cols-2">
            {kind === 'PERCENT' ? (
              <TextField
                label="Desconto (%)"
                required
                type="number"
                inputMode="numeric"
                min={1}
                max={100}
                step={1}
                error={errors.percent?.message}
                {...register('percent', { valueAsNumber: true })}
              />
            ) : (
              <Controller
                control={control}
                name="amountCents"
                render={({ field }) => (
                  <FormField label="Desconto (R$)" required error={errors.amountCents?.message}>
                    {(controlProps) => (
                      <CurrencyInput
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
            )}

            <div className="grid content-start gap-2">
              <span className="font-semibold">Preço com desconto</span>
              <p className="flex min-h-12 items-center gap-2 text-base">
                <span className="text-muted-foreground line-through">
                  {formatCents(service.priceCents)}
                </span>
                <span className="font-semibold text-[#146c43]">{formatCents(preview)}</span>
              </p>
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              label="Início"
              required
              type="date"
              min={today}
              error={errors.startDate?.message}
              {...register('startDate', { deps: ['endDate'] })}
            />
            <TextField
              label="Fim"
              required
              type="date"
              min={today}
              error={errors.endDate?.message}
              {...register('endDate')}
            />
          </div>

          <div className="flex justify-end">
            <Button type="submit" className="rounded-full">
              {create.isPending ? 'Adicionando…' : 'Adicionar promoção'}
            </Button>
          </div>
        </fieldset>
      </form>

      {removing && (
        <PanelDialog
          confirm
          title="Remover promoção?"
          locked={remove.isPending}
          onClose={() => setRemoving(null)}
        >
          <p>
            {describeDiscount(removing)} ({describePeriod(removing)}) deixará de valer para novas
            reservas. Reservas já confirmadas mantêm o preço.
          </p>
          {mutationError(remove.error) && (
            <p className="error-notice" role="alert">
              {mutationError(remove.error)}
            </p>
          )}
          <AlertDialogFooter>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              disabled={remove.isPending}
              onClick={() => setRemoving(null)}
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="rounded-full"
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(removing.id, {
                  onSuccess: () => {
                    setRemoving(null);
                    toast.success('Promoção removida.');
                  },
                  onError: (cause) => {
                    if (isSessionError(cause)) onSessionExpired();
                  },
                })
              }
            >
              {remove.isPending ? 'Removendo…' : 'Remover promoção'}
            </Button>
          </AlertDialogFooter>
        </PanelDialog>
      )}
    </div>
  );
}
