'use client';

import { Ban, Coffee, Plus, TriangleAlert } from 'lucide-react';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { customerName, localClock, STATUS_NAMES } from '../../../../lib/agenda';
import type {
  AppointmentStatus,
  DailyAgenda,
  ManagementAppointmentSummary,
} from '../../../../lib/appointments';
import type { AvailabilityConfiguration, Professional } from '../../../../lib/catalog';
import { cn } from '../../../../lib/utils';
import { Avatar } from '../../../_components/panel-ui';

/** Altura de uma hora na grade, em pixels. */
const HOUR = 112;
const TOP = 12;

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const timeLabel = (value: number) =>
  `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;

const statusStyle: Record<AppointmentStatus, string> = {
  CONFIRMED: 'border-l-primary! bg-accent! text-foreground hover:bg-[#ffe8d4]!',
  COMPLETED: 'border-l-[#146c43]! bg-[#e7f5ee]! text-foreground hover:bg-[#d9efe4]!',
  NO_SHOW: 'border-l-destructive! bg-[#fff0f0]! text-foreground hover:bg-[#ffe4e4]!',
  CANCELLED: 'border-l-muted-foreground! bg-muted! text-muted-foreground',
};

// Botões vivem em `.panel-main` (panel.css, fora de camadas); `!` neutraliza o estilo global.
const reset = 'min-h-0! rounded-lg! border-0! p-0! font-normal!';

export function DayGrid({
  agenda,
  professionals,
  configurations,
  locked,
  onOpen,
  onNew,
  pendingDurations,
  onResize,
}: {
  agenda: DailyAgenda;
  professionals: Professional[];
  configurations: Record<string, AvailabilityConfiguration>;
  locked: boolean;
  onOpen: (id: string) => void;
  onNew: (professionalId: string, localTime: string) => void;
  /** Durações alteradas aguardando confirmação do gestor (prévia na grade). */
  pendingDurations: Record<string, number>;
  onResize: (item: ManagementAppointmentSummary, durationMinutes: number) => void;
}) {
  const [now, setNow] = useState<Date | null>(null);
  const [drag, setDrag] = useState<{ id: string; duration: number } | null>(null);
  const dragRef = useRef<{
    id: string;
    startY: number;
    startMinute: number;
    initial: number;
  } | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 30_000);

    return () => clearInterval(timer);
  }, []);

  const weekday = new Date(`${agenda.date}T12:00:00Z`).getUTCDay();
  const workingOf = (id: string) =>
    configurations[id]?.weekly.find((day) => day.weekday === weekday)?.intervals ?? [];
  const intervals = professionals.flatMap((professional) => workingOf(professional.id));
  const visibleAppointments = agenda.appointments.filter((item) => item.status !== 'CANCELLED');

  const first =
    Math.floor(
      Math.min(
        540,
        ...intervals.map((i) => minutes(i.start)),
        ...agenda.appointments.map((i) => minutes(i.localTime)),
      ) / 60,
    ) * 60;
  const last =
    Math.ceil(
      Math.max(
        1140,
        ...intervals.map((i) => minutes(i.end)),
        ...agenda.appointments.map((i) => minutes(i.localTime) + i.service.durationMinutes),
      ) / 60,
    ) * 60;
  const height = ((last - first) * HOUR) / 60 + TOP * 2;
  const hours = Array.from({ length: (last - first) / 60 + 1 }, (_, index) => first + index * 60);
  const geometry = (start: number, end: number): CSSProperties => ({
    top: TOP + ((start - first) * HOUR) / 60,
    height: Math.max(22, ((end - start) * HOUR) / 60 - 3),
  });
  const columns = {
    gridTemplateColumns: `64px repeat(${Math.max(1, professionals.length)}, minmax(220px, 1fr))`,
  };
  const hourLines: CSSProperties = {
    backgroundImage: `repeating-linear-gradient(to bottom, var(--color-border) 0 1px, transparent 1px ${HOUR}px)`,
    backgroundPositionY: TOP,
  };

  const currentDate = now
    ? new Intl.DateTimeFormat('sv-SE', {
        timeZone: agenda.timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(now)
    : '';
  const currentTime = now ? localClock(now.toISOString(), agenda.timezone) : '';
  const currentMinute = currentTime ? minutes(currentTime) : -1;
  const showNow = currentDate === agenda.date && currentMinute >= first && currentMinute <= last;

  /** Duração exibida: arrasto em andamento > alteração aguardando confirmação > confirmada. */
  const durationOf = (item: ManagementAppointmentSummary) =>
    drag?.id === item.id
      ? drag.duration
      : (pendingDurations[item.id] ?? item.service.durationMinutes);

  function startResize(event: React.PointerEvent<HTMLElement>, item: ManagementAppointmentSummary) {
    if (locked || event.button !== 0) return;

    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);

    const startMinute = minutes(item.localTime);
    const initial = durationOf(item);

    dragRef.current = { id: item.id, startY: event.clientY, startMinute, initial };
    setDrag({ id: item.id, duration: initial });
  }

  /** Fim acompanha o ponteiro em passos de 15 min na grade; mínimo 15 min; até 24:00. */
  function draggedDuration(clientY: number) {
    const current = dragRef.current;

    if (!current) return 0;

    const end = current.startMinute + current.initial + ((clientY - current.startY) * 60) / HOUR;
    const snapped = Math.round(end / 15) * 15;

    return Math.min(Math.max(snapped, current.startMinute + 15), 1440) - current.startMinute;
  }

  function finishResize(
    event: React.PointerEvent<HTMLElement>,
    item: ManagementAppointmentSummary,
  ) {
    if (!dragRef.current) return;

    const next = draggedDuration(event.clientY);
    // Compara com a duração antes do arrasto (confirmada ou aguardando confirmação).
    const before = pendingDurations[item.id] ?? item.service.durationMinutes;

    dragRef.current = null;
    setDrag(null);

    if (next !== before) onResize(item, next);
  }

  function card(item: ManagementAppointmentSummary) {
    const start = minutes(item.localTime);
    const duration = durationOf(item);
    const end = timeLabel(start + duration);
    const compact = duration < 45;
    const changed = duration !== item.service.durationMinutes;
    const resizable = item.allowedActions.resize && !locked;

    return (
      <div
        key={item.id}
        style={geometry(start, start + duration)}
        className={cn(
          'group/card absolute right-1.5 left-1.5 z-10',
          drag?.id === item.id && 'z-30',
        )}
      >
        <button
          type="button"
          disabled={locked}
          onClick={() => onOpen(item.id)}
          className={cn(
            reset,
            'flex size-full cursor-pointer flex-col items-start gap-0.5 overflow-hidden border-l-4! px-3! text-left text-sm shadow-xs transition-shadow hover:shadow-md disabled:cursor-not-allowed',
            compact ? 'justify-center py-0.5!' : 'py-1.5!',
            statusStyle[item.status],
            changed && 'ring-2 ring-primary/40',
          )}
          aria-label={`${customerName(item)}, ${item.service.name}, ${item.localTime} às ${end}, ${STATUS_NAMES[item.status]}`}
        >
          {compact ? (
            <span className="flex w-full items-center gap-1.5 truncate">
              <span className="text-xs text-muted-foreground tabular-nums">
                {item.localTime}–{end}
              </span>
              <span className="truncate font-semibold">{customerName(item)}</span>
              <span className="truncate text-xs text-muted-foreground">· {item.service.name}</span>
            </span>
          ) : (
            <>
              <span className="flex w-full items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                {item.localTime}–{end}
                {item.status !== 'CONFIRMED' && (
                  <span className="font-semibold">{STATUS_NAMES[item.status]}</span>
                )}
              </span>
              <span className="w-full truncate font-semibold">{customerName(item)}</span>
              <span className="w-full truncate text-muted-foreground">{item.service.name}</span>
              {item.catalogWarnings.length > 0 && (
                <span className="flex items-center gap-1 text-xs text-[#b54708]">
                  <TriangleAlert className="size-3" aria-hidden="true" />
                  Cadastro desativado
                </span>
              )}
            </>
          )}
        </button>

        {resizable && (
          <div
            role="slider"
            tabIndex={0}
            aria-label={`Duração de ${customerName(item)}`}
            aria-valuemin={15}
            aria-valuemax={1440 - start}
            aria-valuenow={duration}
            aria-valuetext={`${duration} minutos, até ${end}. Setas para cima e para baixo ajustam 15 minutos.`}
            title="Arraste para mudar a duração"
            className="absolute right-0 -bottom-1 left-0 flex h-3 cursor-ns-resize touch-none items-center justify-center rounded-b-lg outline-none focus-visible:bg-primary/15"
            onPointerDown={(event) => startResize(event, item)}
            onPointerMove={(event) => {
              if (dragRef.current?.id === item.id)
                setDrag({ id: item.id, duration: draggedDuration(event.clientY) });
            }}
            onPointerUp={(event) => finishResize(event, item)}
            onPointerCancel={() => {
              dragRef.current = null;
              setDrag(null);
            }}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;

              event.preventDefault();

              const next = Math.min(
                Math.max(duration + (event.key === 'ArrowDown' ? 15 : -15), 15),
                1440 - start,
              );

              if (next !== duration) onResize(item, next);
            }}
          >
            <span className="h-1 w-8 rounded-full bg-foreground/30 opacity-0 transition-opacity group-hover/card:opacity-100 group-focus-within/card:opacity-100" />
          </div>
        )}
      </div>
    );
  }

  return (
    <section
      aria-label={`Agenda de ${agenda.date}`}
      className="overflow-hidden rounded-xl border bg-white shadow-xs"
    >
      <div className="overflow-x-auto">
        <div className="min-w-fit">
          <div className="grid border-b" style={columns}>
            <div />
            {professionals.map((professional) => {
              const working = workingOf(professional.id);
              const count = agenda.appointments.filter(
                (item) => item.professional.id === professional.id && item.status !== 'CANCELLED',
              ).length;

              return (
                <div key={professional.id} className="flex items-center gap-3 border-l px-4 py-3">
                  <Avatar name={professional.name} className="size-9! text-xs!" />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">
                      {professional.name}
                      {!professional.active && (
                        <span className="font-normal text-muted-foreground"> · inativo</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {count} agendamento(s) ·{' '}
                      {working.map((interval) => `${interval.start}–${interval.end}`).join(', ') ||
                        'Folga'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="relative grid" style={{ ...columns, height }}>
            <div className="relative">
              {hours.map((hour) => (
                <span
                  key={hour}
                  className="absolute right-3 -translate-y-1/2 text-xs text-muted-foreground tabular-nums"
                  style={{ top: TOP + ((hour - first) * HOUR) / 60 }}
                >
                  {timeLabel(hour)}
                </span>
              ))}
            </div>

            {professionals.map((professional) => {
              const working = workingOf(professional.id);
              const gaps = working
                .slice(1)
                .map((interval, index) => ({ start: working[index].end, end: interval.start }));
              const outside = working.length
                ? [
                    ...(minutes(working[0].start) > first
                      ? [{ start: timeLabel(first), end: working[0].start }]
                      : []),
                    ...(minutes(working[working.length - 1].end) < last
                      ? [{ start: working[working.length - 1].end, end: timeLabel(last) }]
                      : []),
                  ]
                : [{ start: timeLabel(first), end: timeLabel(last) }];
              const blocks =
                configurations[professional.id]?.blocks.filter(
                  (block) => block.date === agenda.date,
                ) ?? [];
              const free = professional.active
                ? Array.from(
                    { length: (last - first) / 15 },
                    (_, index) => first + index * 15,
                  ).filter(
                    (minute) =>
                      working.some(
                        (interval) =>
                          minute >= minutes(interval.start) && minute < minutes(interval.end),
                      ) &&
                      !blocks.some(
                        (block) => minute >= minutes(block.start) && minute < minutes(block.end),
                      ) &&
                      !visibleAppointments.some(
                        (item) =>
                          item.professional.id === professional.id &&
                          minute >= minutes(item.localTime) &&
                          minute < minutes(item.localTime) + item.service.durationMinutes,
                      ),
                  )
                : [];

              return (
                <div key={professional.id} className="relative border-l" style={hourLines}>
                  {free.map((minute, index) => (
                    <button
                      key={minute}
                      type="button"
                      tabIndex={index === 0 ? 0 : -1}
                      data-free-slot=""
                      disabled={locked}
                      style={geometry(minute, minute + 15)}
                      className={cn(
                        reset,
                        'group absolute right-1.5 left-1.5 flex cursor-pointer items-center gap-1.5 bg-transparent! px-3! text-xs text-primary opacity-0 transition-opacity hover:bg-accent! hover:opacity-100 focus-visible:bg-accent! focus-visible:opacity-100 disabled:hidden',
                      )}
                      aria-label={`Agendar às ${timeLabel(minute)} com ${professional.name}. Use as setas para percorrer os horários.`}
                      onClick={() => onNew(professional.id, timeLabel(minute))}
                      onKeyDown={(event) => {
                        if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;

                        event.preventDefault();

                        const buttons = [
                          ...(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                            '[data-free-slot]',
                          ) ?? []),
                        ];
                        const current = buttons.indexOf(event.currentTarget);
                        const next =
                          event.key === 'Home'
                            ? 0
                            : event.key === 'End'
                              ? buttons.length - 1
                              : Math.max(
                                  0,
                                  Math.min(
                                    buttons.length - 1,
                                    current + (event.key === 'ArrowDown' ? 1 : -1),
                                  ),
                                );

                        buttons[next]?.focus();
                      }}
                    >
                      <Plus className="size-3.5" aria-hidden="true" />
                      Agendar às {timeLabel(minute)}
                    </button>
                  ))}

                  {outside.map((period) => (
                    <div
                      key={period.start}
                      className="absolute right-0 left-0 bg-[repeating-linear-gradient(135deg,#f3f0e980_0_6px,#e6e1d680_6px_7px)] px-3 py-2 text-xs text-muted-foreground"
                      style={geometry(minutes(period.start), minutes(period.end))}
                    >
                      Fora do expediente
                    </div>
                  ))}

                  {gaps.map((gap) => (
                    <div
                      key={gap.start}
                      className="absolute right-1.5 left-1.5 flex items-start gap-1.5 rounded-lg border border-dashed bg-[#faf8f3] px-3 py-1.5 text-xs text-muted-foreground"
                      style={geometry(minutes(gap.start), minutes(gap.end))}
                    >
                      <Coffee className="size-3.5 flex-none" aria-hidden="true" />
                      Intervalo · {gap.start}–{gap.end}
                    </div>
                  ))}

                  {blocks.map((block) => (
                    <div
                      key={`${block.start}-${block.end}`}
                      className="absolute right-1.5 left-1.5 z-10 grid content-start gap-0.5 overflow-hidden rounded-lg border border-dashed border-[#cfc9bb] bg-muted px-3 py-1.5 text-xs"
                      style={geometry(minutes(block.start), minutes(block.end))}
                    >
                      <span className="flex items-center gap-1.5 font-semibold text-muted-foreground">
                        <Ban className="size-3.5" aria-hidden="true" />
                        Bloqueado · {block.start}–{block.end}
                      </span>
                      <span className="truncate">{block.reason}</span>
                    </div>
                  ))}

                  {visibleAppointments
                    .filter((item) => item.professional.id === professional.id)
                    .map(card)}
                </div>
              );
            })}

            {showNow && (
              <div
                className="pointer-events-none absolute right-0 left-0 z-20 flex items-center"
                style={{ top: TOP + ((currentMinute - first) * HOUR) / 60 }}
                aria-hidden="true"
              >
                <span className="w-16 pr-1 text-right">
                  <span className="rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-semibold text-primary-foreground tabular-nums">
                    {currentTime}
                  </span>
                </span>
                <span className="size-2 -translate-x-1 rounded-full bg-primary" />
                <span className="h-0.5 flex-1 bg-primary" />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
