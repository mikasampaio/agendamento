'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Info } from 'lucide-react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { TextareaField, TextField } from '../../../../components/form/form-field';
import { MultiSelectField } from '../../../../components/form/multi-select-field';
import { Button } from '../../../../components/ui/button';
import { Switch } from '../../../../components/ui/switch';
import type { Professional, ProfessionalInput, Service } from '../../../../lib/catalog';

const professionalSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Informe pelo menos 2 caracteres.')
    .max(100, 'Use no máximo 100 caracteres.'),
  bio: z.string().trim().max(2000, 'Use no máximo 2000 caracteres.'),
  active: z.boolean(),
  serviceIds: z.array(z.string()),
});

type ProfessionalValues = z.infer<typeof professionalSchema>;

export function ProfessionalEditor({
  professional,
  services,
  busy,
  save,
  cancel,
}: {
  professional: Professional | null;
  services: Service[];
  busy: boolean;
  save: (input: ProfessionalInput) => void;
  cancel: () => void;
}) {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<ProfessionalValues>({
    resolver: zodResolver(professionalSchema),
    defaultValues: {
      name: professional?.name ?? '',
      bio: professional?.bio ?? '',
      active: professional?.active ?? true,
      serviceIds: professional?.serviceIds ?? [],
    },
  });

  const futureReservations = professional?.futureReservationCount ?? 0;

  // Serviços inativos não são oferecidos. Se o profissional já tiver algum, ele permanece no valor
  // (fora da lista) para que salvar não remova a habilitação sem aviso.
  const activeServices = services
    .filter((service) => service.active)
    .map((service) => ({ value: service.id, label: service.name }));

  return (
    <form
      noValidate
      // O PanelDialog pergunta antes de fechar quando há `form[data-dirty="true"]`.
      data-dirty={isDirty}
      className="grid gap-6 text-base leading-6"
      onSubmit={(event) => void handleSubmit((values) => save(values))(event)}
    >
      {professional && futureReservations > 0 && (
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
          label="Nome do profissional"
          required
          maxLength={100}
          autoComplete="off"
          error={errors.name?.message}
          {...register('name')}
        />

        <TextareaField
          label="Apresentação"
          maxLength={2000}
          helper="Exibida no aplicativo ao escolher o profissional."
          error={errors.bio?.message}
          {...register('bio')}
        />

        <Controller
          control={control}
          name="active"
          render={({ field }) => (
            <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border px-4 py-3">
              <span className="grid">
                <span className="font-semibold">Ativo no catálogo</span>
                <span className="text-sm text-muted-foreground">
                  Inativo não recebe novas reservas. Histórico e agendamentos existentes são
                  mantidos.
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

        <Controller
          control={control}
          name="serviceIds"
          render={({ field }) => (
            <MultiSelectField
              label="Serviços que pode atender"
              placeholder="Selecione os serviços"
              emptyMessage="Nenhum serviço ativo. Cadastre ou reative um serviço."
              options={activeServices}
              value={field.value}
              onChange={field.onChange}
              onBlur={field.onBlur}
              disabled={busy}
            />
          )}
        />

        <div className="form-actions">
          <Button type="button" variant="outline" onClick={cancel}>
            Cancelar
          </Button>
          <Button className="primary-action" type="submit">
            {busy ? 'Salvando…' : professional ? 'Salvar alterações' : 'Cadastrar profissional'}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
