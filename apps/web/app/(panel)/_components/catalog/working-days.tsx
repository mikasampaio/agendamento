'use client';

import { Tooltip, TooltipContent, TooltipTrigger } from '../../../../components/ui/tooltip';
import { useAvailabilityConfig } from '../../../../lib/hooks/use-availability-config';
import { WEEK_ORDER, WEEKDAY_LABELS } from '../../../../lib/schedule';
import { cn } from '../../../../lib/utils';

/** Iniciais na ordem do painel: segunda a domingo. */
const INITIALS: Record<number, string> = { 0: 'D', 1: 'S', 2: 'T', 3: 'Q', 4: 'Q', 5: 'S', 6: 'S' };

/** Dias de atendimento do expediente semanal; cada dia mostra os horários ao passar o mouse ou focar. */
export function WorkingDays({ professionalId }: { professionalId: string }) {
  const config = useAvailabilityConfig(professionalId);

  if (config.isError) return <span className="text-sm text-muted-foreground">Indisponível</span>;

  return (
    <ul
      className="flex gap-1.5"
      aria-label="Dias de trabalho"
      aria-busy={config.isPending || undefined}
    >
      {WEEK_ORDER.map((weekday) => {
        const intervals =
          config.data?.weekly.find((day) => day.weekday === weekday)?.intervals ?? [];
        const working = intervals.length > 0;
        const hours = working
          ? intervals.map(({ start, end }) => `${start}–${end}`).join(', ')
          : 'Folga';
        const description = `${WEEKDAY_LABELS[weekday]}: ${hours}`;

        return (
          <li key={weekday}>
            {config.isPending ? (
              <span className="block size-7 animate-pulse rounded-full bg-muted" />
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    aria-label={description}
                    className={cn(
                      // `.panel-main button` (panel.css) vence utilitários; `!` mantém o círculo.
                      'grid size-7! min-h-0! cursor-default place-items-center rounded-full! border-0! p-0! text-xs! font-semibold! focus-visible:outline-2! focus-visible:outline-offset-2!',
                      working
                        ? 'bg-primary! text-primary-foreground! hover:bg-primary!'
                        : 'bg-muted! text-muted-foreground! hover:bg-muted!',
                    )}
                  >
                    {INITIALS[weekday]}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top">
                  <p className="font-semibold">{WEEKDAY_LABELS[weekday]}</p>
                  <p>{hours}</p>
                </TooltipContent>
              </Tooltip>
            )}
          </li>
        );
      })}
    </ul>
  );
}
