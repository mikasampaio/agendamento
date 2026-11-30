'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { TextField } from '../../../../components/form/form-field';
import { Button } from '../../../../components/ui/button';
import { Switch } from '../../../../components/ui/switch';
import type { Category, CategoryInput } from '../../../../lib/catalog';

const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Informe pelo menos 2 caracteres.')
    .max(100, 'Use no máximo 100 caracteres.'),
  active: z.boolean(),
});

type CategoryValues = z.infer<typeof categorySchema>;

export function CategoryEditor({
  category,
  busy,
  save,
  cancel,
}: {
  category: Category | null;
  busy: boolean;
  save: (input: CategoryInput) => void;
  cancel: () => void;
}) {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm<CategoryValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: category?.name ?? '',
      active: category?.active ?? true,
    },
  });

  return (
    <form
      noValidate
      // O PanelDialog pergunta antes de fechar quando há `form[data-dirty="true"]`.
      data-dirty={isDirty}
      className="grid gap-6 text-base leading-6"
      onSubmit={(event) => void handleSubmit((values) => save(values))(event)}
    >
      <fieldset className="grid min-w-0 gap-6" disabled={busy}>
        <TextField
          label="Nome da categoria"
          required
          maxLength={100}
          autoComplete="off"
          placeholder="Ex.: Corte"
          error={errors.name?.message}
          {...register('name')}
        />

        <Controller
          control={control}
          name="active"
          render={({ field }) => (
            <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border px-4 py-3">
              <span className="grid">
                <span className="font-semibold">Ativa como filtro</span>
                <span className="text-sm text-muted-foreground">
                  Inativa deixa de aparecer como filtro no app. Os serviços mantêm a categoria.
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
            {busy ? 'Salvando…' : category ? 'Salvar alterações' : 'Cadastrar categoria'}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
