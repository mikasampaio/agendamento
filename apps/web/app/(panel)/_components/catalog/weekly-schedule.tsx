'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { ChevronDown, Copy, Moon, PlusCircle, Trash2 } from 'lucide-react';
import { useEffect } from 'react';
import {
  type Control,
  type FieldErrors,
  type UseFormRegister,
  type UseFormSetValue,
  useFieldArray,
  useForm,
  useWatch,
} from 'react-hook-form';
import { z } from 'zod';
import { Button } from '../../../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../../../components/ui/dropdown-menu';
import { Switch } from '../../../../components/ui/switch';
import type { AvailabilityConfiguration } from '../../../../lib/catalog';
import {
  BUSINESS_DAYS,
  DEFAULT_INTERVAL,
  intervalProblem,
  nextInterval,
  timeOptions,
  WEEK_ORDER,
  WEEKDAY_LABELS,
} from '../../../../lib/schedule';
import { cn } from '../../../../lib/utils';

const weeklySchema = z.object({
  days: z.array(
    z
      .object({
        weekday: z.number(),
        intervals: z.array(z.object({ start: z.string(), end: z.string() })).max(12),
      })
      .superRefine((day, context) => {
        day.intervals.forEach((_, index) => {
          const problem = intervalProblem(day.intervals, index);

          if (problem)
            context.addIssue({
              code: 'custom',
              message: problem,
              path: ['intervals', index, 'end'],
            });
        });
      }),
  ),
});

type WeeklyValues = z.infer<typeof weeklySchema>;
type Weekly = AvailabilityConfiguration['weekly'];

function toFormValues(weekly: Weekly): WeeklyValues {
  return {
    days: WEEK_ORDER.map((weekday) => ({
      weekday,
      intervals: (weekly.find((day) => day.weekday === weekday)?.intervals ?? []).map(
        ({ start, end }) => ({ start, end }),
      ),
    })),
  };
}

// `.panel-main button` (panel.css, fora de camadas) vence utilitários; `!` mantém o botão de ícone.
const iconButton =
  'size-10! min-h-0! rounded-full! border-0! bg-transparent! p-0! hover:bg-accent! disabled:opacity-40';

export function WeeklySchedule({
  weekly,
  saving,
  onSave,
  onDirtyChange,
}: {
  weekly: Weekly;
  saving: boolean;
  onSave: (weekly: Weekly) => Promise<unknown>;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const {
    control,
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isDirty },
  } = useForm<WeeklyValues>({
    resolver: zodResolver(weeklySchema),
    defaultValues: toFormValues(weekly),
    mode: 'onChange',
  });

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);

  async function save(values: WeeklyValues) {
    await onSave(values.days);

    reset(values);
  }

  const invalid = Boolean(errors.days);

  return (
    <form
      className="@container"
      noValidate
      onSubmit={(event) => void handleSubmit(save)(event).catch(() => undefined)}
    >
      <fieldset disabled={saving} className="min-w-0 divide-y">
        {WEEK_ORDER.map((weekday, index) => (
          <DayRow
            key={weekday}
            index={index}
            control={control}
            register={register}
            setValue={setValue}
            errors={errors}
          />
        ))}
      </fieldset>

      <div className="flex flex-col gap-4 border-t bg-[#fafbfc] px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
        <span
          className={cn(
            'text-sm',
            isDirty || invalid ? 'font-semibold text-foreground' : 'text-muted-foreground',
          )}
        >
          {invalid
            ? 'Corrija os horários destacados para salvar.'
            : isDirty
              ? 'Alterações não salvas — salve ou descarte antes de trocar de profissional ou aba.'
              : 'Nenhuma alteração pendente'}
        </span>

        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="outline"
            className="min-h-12! flex-1 rounded-full! text-base! md:flex-none"
            disabled={saving || !isDirty}
            onClick={() => reset()}
          >
            Descartar
          </Button>
          <Button
            type="submit"
            className="primary-action min-h-12! flex-1 rounded-full! text-base! md:flex-none"
            disabled={saving || !isDirty || invalid}
          >
            {saving ? 'Salvando…' : 'Salvar expediente'}
          </Button>
        </div>
      </div>
    </form>
  );
}

function DayRow({
  index,
  control,
  register,
  setValue,
  errors,
}: {
  index: number;
  control: Control<WeeklyValues>;
  register: UseFormRegister<WeeklyValues>;
  setValue: UseFormSetValue<WeeklyValues>;
  errors: FieldErrors<WeeklyValues>;
}) {
  const weekday = WEEK_ORDER[index];
  const label = WEEKDAY_LABELS[weekday];
  const name = `days.${index}.intervals` as const;

  const { fields, append, remove, replace } = useFieldArray({ control, name });
  const intervals = useWatch({ control, name }) ?? [];

  const working = fields.length > 0;

  function copyTo(targets: readonly number[]) {
    const copy = intervals.map(({ start, end }) => ({ start, end }));

    for (const target of targets) {
      const targetIndex = (WEEK_ORDER as readonly number[]).indexOf(target);

      if (targetIndex === index) continue;

      setValue(`days.${targetIndex}.intervals`, copy, { shouldDirty: true, shouldValidate: true });
    }
  }

  return (
    <div className="grid gap-3 px-5 py-4 md:px-6 @2xl:grid-cols-[200px_minmax(0,1fr)] @2xl:items-start">
      <label className="flex min-h-12 cursor-pointer items-center gap-3 font-semibold">
        <Switch
          checked={working}
          onCheckedChange={(checked) => (checked ? append({ ...DEFAULT_INTERVAL }) : replace([]))}
        />
        {label}
      </label>

      {!working && (
        <div className="flex min-h-12 items-center gap-2 rounded-xl bg-muted px-4 text-muted-foreground">
          <Moon className="size-4" aria-hidden="true" />
          Fechado
        </div>
      )}

      {working && (
        <div className="grid gap-3">
          {fields.map((field, intervalIndex) => {
            const error = errors.days?.[index]?.intervals?.[intervalIndex]?.end?.message;
            const current = intervals[intervalIndex];
            const position = `intervalo ${intervalIndex + 1} de ${label}`;
            const errorId = `${field.id}-error`;

            return (
              <div key={field.id} className="grid gap-1">
                <div className="flex flex-wrap items-center gap-2 @md:flex-nowrap">
                  <TimeSelect
                    label={`Início do ${position}`}
                    options={timeOptions('start', current?.start)}
                    invalid={Boolean(error)}
                    {...register(`days.${index}.intervals.${intervalIndex}.start`, {
                      deps: [name],
                    })}
                  />

                  <span className="text-muted-foreground">até</span>

                  <TimeSelect
                    label={`Término do ${position}`}
                    options={timeOptions('end', current?.end)}
                    invalid={Boolean(error)}
                    describedBy={error ? errorId : undefined}
                    {...register(`days.${index}.intervals.${intervalIndex}.end`, {
                      deps: [name],
                    })}
                  />

                  <div className="flex w-full items-center gap-1 @md:w-[132px]">
                    {intervalIndex === 0 && (
                      <>
                        <Button
                          type="button"
                          variant="ghost"
                          className={cn(iconButton, 'text-primary!')}
                          aria-label={`Adicionar intervalo em ${label}`}
                          title="Adicionar intervalo"
                          disabled={fields.length >= 12}
                          onClick={() => append(nextInterval(intervals))}
                        >
                          <PlusCircle className="size-5" aria-hidden="true" />
                        </Button>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              type="button"
                              variant="ghost"
                              className={cn(iconButton, 'text-primary!')}
                              aria-label={`Copiar horários de ${label}`}
                              title="Copiar horários para outros dias"
                            >
                              <Copy className="size-5" aria-hidden="true" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="min-w-56">
                            <DropdownMenuLabel>Copiar horários de {label} para</DropdownMenuLabel>
                            <DropdownMenuItem onSelect={() => copyTo(WEEK_ORDER)}>
                              Todos os dias
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => copyTo(BUSINESS_DAYS)}>
                              Dias úteis (segunda a sexta)
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {WEEK_ORDER.filter((day) => day !== weekday).map((day) => (
                              <DropdownMenuItem key={day} onSelect={() => copyTo([day])}>
                                {WEEKDAY_LABELS[day]}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </>
                    )}

                    {intervalIndex > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        className={cn(iconButton, 'text-destructive! hover:bg-[#fff0f0]!')}
                        aria-label={`Remover ${position}`}
                        title="Remover intervalo"
                        onClick={() => remove(intervalIndex)}
                      >
                        <Trash2 className="size-5" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </div>

                {error && (
                  <p id={errorId} className="text-sm text-destructive" role="alert">
                    {error}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function TimeSelect({
  label,
  options,
  invalid,
  describedBy,
  ...props
}: Omit<React.ComponentProps<'select'>, 'children'> & {
  label: string;
  options: string[];
  invalid?: boolean;
  describedBy?: string;
}) {
  return (
    <div className="relative min-w-0 flex-1 @md:w-36 @md:flex-none">
      <select
        {...props}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="min-h-12! w-full cursor-pointer appearance-none rounded-full! border border-input bg-white py-2.5 pr-10! pl-4 text-base! leading-6! tabular-nums transition-[border-color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/15 aria-invalid:border-destructive!"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
  );
}
