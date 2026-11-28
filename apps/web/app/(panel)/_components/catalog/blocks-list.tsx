'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarOff, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { TextField } from '../../../../components/form/form-field';
import { AlertDialogFooter } from '../../../../components/ui/alert-dialog';
import { Button } from '../../../../components/ui/button';
import type { AvailabilityConfiguration, Professional } from '../../../../lib/catalog';
import { toMinutes } from '../../../../lib/schedule';
import { PanelDialog } from '../../../_components/panel-dialog';

type Blocks = AvailabilityConfiguration['blocks'];

const blockSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data.'),
    start: z.string().regex(/^\d{2}:\d{2}$/, 'Informe o início.'),
    end: z.string().regex(/^\d{2}:\d{2}$/, 'Informe o término.'),
    reason: z
      .string()
      .trim()
      .min(2, 'Informe pelo menos 2 caracteres.')
      .max(200, 'Use no máximo 200 caracteres.'),
  })
  .refine((block) => toMinutes(block.end) > toMinutes(block.start), {
    message: 'O término deve ser depois do início.',
    path: ['end'],
  });

type BlockValues = z.infer<typeof blockSchema>;

const formatDate = (date: string) =>
  new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  );

const pillButton = 'min-h-12! rounded-full! text-base!';

export function BlocksList({
  professional,
  blocks,
  saving,
  error,
  onSave,
}: {
  professional: Professional;
  blocks: Blocks;
  saving: boolean;
  error: string;
  onSave: (blocks: Blocks) => Promise<unknown>;
}) {
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<number | null>(null);

  return (
    <>
      <div className="flex flex-col gap-4 px-5 py-5 md:flex-row md:items-center md:justify-between md:px-6">
        <div>
          <h2 className="text-lg leading-7 font-semibold">Bloqueios cadastrados</h2>
          <p className="text-sm text-muted-foreground">
            Períodos em que {professional.name} não atende, além das folgas do expediente.
          </p>
        </div>

        <Button
          className={`primary-action ${pillButton}`}
          type="button"
          disabled={saving}
          onClick={() => setCreating(true)}
        >
          <Plus className="size-4" aria-hidden="true" />
          Novo bloqueio
        </Button>
      </div>

      {blocks.length === 0 ? (
        <div className="mx-5 mb-6 grid place-items-center gap-2 rounded-xl border border-dashed px-6 py-10 text-center md:mx-6">
          <CalendarOff className="size-6 text-muted-foreground" aria-hidden="true" />
          <h3 className="font-semibold">Nenhum bloqueio cadastrado</h3>
          <p className="text-sm text-muted-foreground">
            Adicione um período de indisponibilidade para este profissional.
          </p>
        </div>
      ) : (
        <ul className="divide-y border-t" aria-label={`Bloqueios de ${professional.name}`}>
          {blocks.map((block, index) => (
            <li
              key={`${block.date}-${block.start}-${block.end}`}
              className="flex flex-wrap items-center gap-x-6 gap-y-1 px-5 py-4 md:px-6"
            >
              <div className="min-w-0 flex-1">
                <p className="font-semibold first-letter:uppercase">{formatDate(block.date)}</p>
                <p className="text-sm text-muted-foreground">
                  {block.start} – {block.end} · {block.reason}
                </p>
              </div>

              <Button
                type="button"
                variant="ghost"
                className="min-h-10! rounded-full! border-0! bg-transparent! px-3! text-destructive! hover:bg-[#fff0f0]!"
                disabled={saving}
                onClick={() => setRemoving(index)}
              >
                <Trash2 className="size-4" aria-hidden="true" />
                Remover
              </Button>
            </li>
          ))}
        </ul>
      )}

      {creating && (
        <PanelDialog title="Novo bloqueio" locked={saving} onClose={() => setCreating(false)}>
          <BlockForm
            professional={professional}
            saving={saving}
            error={error}
            onCancel={() => setCreating(false)}
            onSubmit={async (block) => {
              await onSave([...blocks, block]);
              setCreating(false);
            }}
          />
        </PanelDialog>
      )}

      {removing !== null && (
        <PanelDialog
          confirm
          title="Remover bloqueio?"
          locked={saving}
          onClose={() => setRemoving(null)}
        >
          <p>
            Este período voltará a seguir o expediente do profissional. Os agendamentos existentes
            serão preservados.
          </p>
          {error && (
            <p className="error-notice" role="alert">
              {error}
            </p>
          )}
          <AlertDialogFooter>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              disabled={saving}
              onClick={() => setRemoving(null)}
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="rounded-full"
              disabled={saving}
              onClick={() =>
                void onSave(blocks.filter((_, index) => index !== removing))
                  .then(() => setRemoving(null))
                  .catch(() => undefined)
              }
            >
              {saving ? 'Removendo…' : 'Remover bloqueio'}
            </Button>
          </AlertDialogFooter>
        </PanelDialog>
      )}
    </>
  );
}

function BlockForm({
  professional,
  saving,
  error,
  onCancel,
  onSubmit,
}: {
  professional: Professional;
  saving: boolean;
  error: string;
  onCancel: () => void;
  onSubmit: (block: BlockValues) => Promise<void>;
}) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<BlockValues>({
    resolver: zodResolver(blockSchema),
    defaultValues: { date: '', start: '09:00', end: '18:00', reason: '' },
  });

  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event) => void handleSubmit(onSubmit)(event).catch(() => undefined)}
    >
      <p className="text-muted-foreground">
        O período será aplicado a {professional.name}, no fuso do estabelecimento.
      </p>

      {error && (
        <p className="error-notice" role="alert">
          {error}
        </p>
      )}

      <fieldset className="grid min-w-0 gap-6" disabled={saving}>
        <TextField
          label="Data"
          required
          type="date"
          error={errors.date?.message}
          {...register('date')}
        />

        <div className="grid gap-6 sm:grid-cols-2">
          <TextField
            label="Início"
            required
            type="time"
            step={900}
            error={errors.start?.message}
            {...register('start', { deps: ['end'] })}
          />
          <TextField
            label="Término"
            required
            type="time"
            step={900}
            error={errors.end?.message}
            {...register('end')}
          />
        </div>

        <TextField
          label="Motivo"
          required
          maxLength={200}
          placeholder="Ex.: consulta médica, curso, feriado"
          error={errors.reason?.message}
          {...register('reason')}
        />

        <div className="form-actions">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancelar
          </Button>
          <Button className="primary-action" type="submit">
            {saving ? 'Salvando…' : 'Salvar bloqueio'}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
