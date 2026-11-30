'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Info } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { CurrencyInput } from '../../../../components/currency-input';
import {
  FormField,
  fieldControlClass,
  SelectField,
  TextareaField,
  TextField,
} from '../../../../components/form/form-field';
import { Button } from '../../../../components/ui/button';
import { Switch } from '../../../../components/ui/switch';
import type { Category, Service, ServiceInput } from '../../../../lib/catalog';
import { MAX_PRICE_CENTS } from '../../../../lib/currency';

const serviceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Informe pelo menos 2 caracteres.')
    .max(100, 'Use no máximo 100 caracteres.'),
  description: z.string().trim().max(2000, 'Use no máximo 2000 caracteres.'),
  durationMinutes: z
    .number('Informe a duração em minutos.')
    .int('Use minutos inteiros.')
    .min(1, 'A duração mínima é 1 minuto.')
    .max(1440, 'A duração máxima é 1440 minutos (24 h).'),
  priceCents: z.number().int().min(0).max(MAX_PRICE_CENTS, 'Valor acima do permitido.'),
  active: z.boolean(),
  categoryId: z.string().min(1, 'Selecione uma categoria.'),
});

type ServiceValues = z.infer<typeof serviceSchema>;

export function ServiceEditor({
  service,
  categories,
  busy,
  save,
  cancel,
}: {
  service: Service | null;
  categories: Category[];
  busy: boolean;
  save: (input: ServiceInput) => void;
  cancel: () => void;
}) {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<ServiceValues>({
    resolver: zodResolver(serviceSchema),
    defaultValues: {
      name: service?.name ?? '',
      description: service?.description ?? '',
      durationMinutes: service?.durationMinutes ?? 30,
      priceCents: service?.priceCents ?? 0,
      active: service?.active ?? true,
      categoryId: service?.categoryId ?? '',
    },
  });

  const futureReservations = service?.futureReservationCount ?? 0;

  // Opções ativas; mantém a categoria atual mesmo se tiver sido desativada, para não descartá-la ao salvar.
  const categoryOptions = categories
    .filter((category) => category.active || category.id === service?.categoryId)
    .map((category) => ({
      value: category.id,
      label: category.active ? category.name : `${category.name} (inativa)`,
    }));

  return (
    <form
      noValidate
      // O PanelDialog pergunta antes de fechar quando há `form[data-dirty="true"]`.
      data-dirty={isDirty}
      className="grid gap-6 text-base leading-6"
      onSubmit={(event) => void handleSubmit((values) => save(values))(event)}
    >
      {service && futureReservations > 0 && (
        <p className="flex gap-3 rounded-xl border bg-muted px-4 py-3 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 flex-none" aria-hidden="true" />
          <span>
            {futureReservations} reserva(s) futura(s) confirmada(s). Desativar preserva essas
            reservas e seus horários; revise a lista de atenção na agenda.
          </span>
        </p>
      )}

      <fieldset className="grid min-w-0 gap-6" disabled={busy}>
        <TextField
          label="Nome do serviço"
          required
          maxLength={100}
          autoComplete="off"
          placeholder="Ex.: Corte masculino"
          error={errors.name?.message}
          {...register('name')}
        />

        <TextareaField
          label="Descrição"
          maxLength={2000}
          placeholder="Ex.: Corte com máquina e tesoura, finalizado com secador."
          error={errors.description?.message}
          {...register('description')}
        />

        <Controller
          control={control}
          name="categoryId"
          render={({ field }) => (
            <SelectField
              label="Categoria"
              required
              helper="Usada como filtro no aplicativo."
              error={errors.categoryId?.message}
              placeholder="Selecione uma categoria"
              ref={field.ref}
              name={field.name}
              value={field.value}
              onChange={(event) => field.onChange(event.target.value)}
              onBlur={field.onBlur}
              options={categoryOptions}
            />
          )}
        />

        <div className="grid gap-6 sm:grid-cols-2">
          <FormField label="Duração" required error={errors.durationMinutes?.message}>
            {(controlProps) => (
              <div className="relative">
                <input
                  {...controlProps}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={1440}
                  step={1}
                  data-slot="input"
                  className={`${fieldControlClass} w-full rounded-full border border-input bg-white py-2.5 pr-16 pl-3 tabular-nums outline-none transition-[border-color,box-shadow] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/15 aria-invalid:border-destructive`}
                  {...register('durationMinutes', { valueAsNumber: true })}
                />
                <span
                  className="pointer-events-none absolute top-1/2 right-5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                >
                  min
                </span>
              </div>
            )}
          </FormField>

          <Controller
            control={control}
            name="priceCents"
            render={({ field }) => (
              <FormField label="Valor" required error={errors.priceCents?.message}>
                {(controlProps) => (
                  <CurrencyInput
                    {...controlProps}
                    ref={field.ref}
                    name={field.name}
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    className={`${fieldControlClass} tabular-nums`}
                  />
                )}
              </FormField>
            )}
          />
        </div>

        <Controller
          control={control}
          name="active"
          render={({ field }) => (
            <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border px-4 py-3">
              <span className="grid">
                <span className="font-semibold">Ativo no catálogo</span>
                <span className="text-sm text-muted-foreground">
                  Inativo deixa de aparecer no app. Agendamentos existentes são mantidos.
                </span>
              </span>
              <Switch
                ref={field.ref}
                checked={field.value}
                onCheckedChange={field.onChange}
                onBlur={field.onBlur}
                className="mt-1"
              />
            </label>
          )}
        />

        <div className="form-actions">
          <Button type="button" variant="outline" onClick={cancel}>
            Cancelar
          </Button>
          <Button className="primary-action" type="submit">
            {busy ? 'Salvando…' : service ? 'Salvar alterações' : 'Cadastrar serviço'}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
