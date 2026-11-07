import { type CSSProperties, useEffect, useState } from 'react';
import { Button } from '../../../../components/ui/button';
import type { DailyAgenda, ManagementAppointmentSummary } from '../../../../lib/appointments';
import type { AvailabilityConfiguration, Professional } from '../../../../lib/catalog';
import { Avatar, Icon } from '../../../_components/panel-ui';

const statuses = {
  CONFIRMED: 'Confirmado',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
  NO_SHOW: 'Não compareceu',
};
const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const timeLabel = (value: number) =>
  `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;

export function DayGrid({
  agenda,
  professionals,
  configurations,
  locked,
  onOpen,
  onNew,
}: {
  agenda: DailyAgenda;
  professionals: Professional[];
  configurations: Record<string, AvailabilityConfiguration>;
  locked: boolean;
  onOpen: (id: string) => void;
  onNew: (professionalId: string, localTime: string) => void;
}) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const timer = window.setInterval(() => setNow(new Date()), 30_000);

    return () => clearInterval(timer);
  }, []);

  const weekday = new Date(`${agenda.date}T12:00:00Z`).getUTCDay();
  const intervals = professionals.flatMap(
    (professional) =>
      configurations[professional.id]?.weekly.find((day) => day.weekday === weekday)?.intervals ??
      [],
  );
  const starts = [
    ...intervals.map((interval) => minutes(interval.start)),
    ...agenda.appointments.map((item) => minutes(item.localTime)),
  ];
  const ends = [
    ...intervals.map((interval) => minutes(interval.end)),
    ...agenda.appointments.map((item) => minutes(item.localTime) + item.service.durationMinutes),
  ];
  const first = Math.floor(Math.min(540, ...starts) / 60) * 60;
  const last = Math.ceil(Math.max(1140, ...ends) / 60) * 60;
  const height = ((last - first) * 112) / 60 + 24;
  const geometry = (start: number, end: number): CSSProperties => ({
    top: 14 + ((start - first) * 112) / 60,
    height: Math.max(24, ((end - start) * 112) / 60 - 4),
  });
  const currentDate = now
    ? new Intl.DateTimeFormat('sv-SE', {
        timeZone: agenda.timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(now)
    : '';
  const currentTime = now
    ? new Intl.DateTimeFormat('pt-BR', {
        timeZone: agenda.timezone,
        hour: '2-digit',
        minute: '2-digit',
      }).format(now)
    : '';
  const currentMinute = minutes(currentTime);

  const card = (item: ManagementAppointmentSummary) => {
    const start = minutes(item.localTime);
    const end = new Intl.DateTimeFormat('pt-BR', {
      timeZone: agenda.timezone,
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(item.endAt));
    const compact = item.service.durationMinutes <= 30;

    return (
      <Button
        key={item.id}
        type="button"
        className={`booking-card status-${item.status} ${compact ? 'compact' : ''}`}
        style={geometry(start, start + item.service.durationMinutes)}
        disabled={locked}
        onClick={() => onOpen(item.id)}
      >
        <span className="booking-top">
          <span>
            {compact
              ? (item.client?.name ?? item.walkInContact?.name ?? 'Balcão')
              : `${item.localTime}–${end}`}
          </span>
          <span className="booking-status">
            <Icon
              name={
                item.status === 'COMPLETED'
                  ? 'success'
                  : item.status === 'CONFIRMED'
                    ? 'check'
                    : 'alert'
              }
            />
            {statuses[item.status]}
          </span>
        </span>
        {!compact && <strong>{item.client?.name ?? item.walkInContact?.name ?? 'Balcão'}</strong>}
        <span className="booking-service">
          {compact && `${item.localTime}–${end} · `}
          {item.service.name}
        </span>
        {item.catalogWarnings.length > 0 && (
          <span className="booking-warning">Atenção: cadastro desativado</span>
        )}
      </Button>
    );
  };

  return (
    <section
      className="day-grid"
      style={{ '--columns': Math.max(1, professionals.length) } as CSSProperties}
      aria-label={`Agenda de ${agenda.date}`}
    >
      <div className="day-grid-scroll">
        <div className="day-grid-head">
          <div />
          {professionals.map((professional) => (
            <div className="professional-heading" key={professional.id}>
              <Avatar name={professional.name} />
              <div>
                <strong>{professional.name}</strong>
                <small>
                  {
                    agenda.appointments.filter((item) => item.professional.id === professional.id)
                      .length
                  }{' '}
                  agendamento(s){!professional.active && ' · Inativo'}
                  {' · '}
                  {configurations[professional.id]?.weekly
                    .find((day) => day.weekday === weekday)
                    ?.intervals.map((interval) => `${interval.start}–${interval.end}`)
                    .join(', ') || 'Sem expediente'}
                </small>
              </div>
            </div>
          ))}
        </div>
        <div className="day-grid-body" style={{ height }}>
          <div className="time-axis">
            {Array.from({ length: (last - first) / 60 + 1 }, (_, index) => (
              <span key={timeLabel(first + index * 60)} style={{ top: index * 112 + 3 }}>
                {timeLabel(first + index * 60)}
              </span>
            ))}
          </div>
          {professionals.map((professional) => {
            const configuration = configurations[professional.id];
            const working =
              configuration?.weekly.find((day) => day.weekday === weekday)?.intervals ?? [];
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
              configuration?.blocks.filter((block) => block.date === agenda.date) ?? [];

            return (
              <div className="professional-column" key={professional.id}>
                {professional.active &&
                  Array.from({ length: (last - first) / 15 }, (_, index) => first + index * 15)
                    .filter(
                      (minute) =>
                        working.some(
                          (interval) =>
                            minute >= minutes(interval.start) && minute < minutes(interval.end),
                        ) &&
                        !blocks.some(
                          (block) => minute >= minutes(block.start) && minute < minutes(block.end),
                        ) &&
                        !agenda.appointments.some(
                          (item) =>
                            item.professional.id === professional.id &&
                            item.status !== 'CANCELLED' &&
                            minute >= minutes(item.localTime) &&
                            minute < minutes(item.localTime) + item.service.durationMinutes,
                        ),
                    )
                    .map((minute, index) => (
                      <Button
                        type="button"
                        key={minute}
                        className="free-slot"
                        tabIndex={index === 0 ? 0 : -1}
                        style={geometry(minute, minute + 15)}
                        disabled={locked}
                        onKeyDown={(event) => {
                          if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
                          event.preventDefault();
                          const buttons = [
                            ...(event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                              '.free-slot',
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
                        aria-label={`Consultar ${timeLabel(minute)} com ${professional.name}. Use as setas para percorrer os horários.`}
                        onClick={() => onNew(professional.id, timeLabel(minute))}
                      >
                        <Icon name="add-blue" />
                        <span>
                          Agendar às {timeLabel(minute)} com {professional.name.split(' ')[0]}
                        </span>
                      </Button>
                    ))}
                {outside.map((period) => (
                  <div
                    key={period.start}
                    className="outside-hours"
                    style={geometry(minutes(period.start), minutes(period.end))}
                  >
                    <span>Fora do expediente</span>
                  </div>
                ))}
                {gaps.map((gap) => (
                  <div
                    key={gap.start}
                    className="schedule-block"
                    style={geometry(minutes(gap.start), minutes(gap.end))}
                  >
                    <span>
                      <Icon name="coffee" />
                      Intervalo
                    </span>
                    <strong>Fora do expediente</strong>
                    <small>
                      {gap.start} – {gap.end}
                    </small>
                  </div>
                ))}
                {blocks.map((block) => (
                  <div
                    key={`${block.start}-${block.end}`}
                    className="schedule-block"
                    style={geometry(minutes(block.start), minutes(block.end))}
                  >
                    <span>
                      <Icon name="blocked" />
                      Bloqueado
                    </span>
                    <strong>{block.reason}</strong>
                    <small>
                      {block.start} – {block.end}
                    </small>
                  </div>
                ))}
                {agenda.appointments
                  .filter(
                    (item) =>
                      item.professional.id === professional.id && item.status !== 'CANCELLED',
                  )
                  .map(card)}
              </div>
            );
          })}
          {currentDate === agenda.date && currentMinute >= first && currentMinute <= last && (
            <div className="current-time" style={{ top: 2 + ((currentMinute - first) * 112) / 60 }}>
              <span>{currentTime}</span>
              <Icon name="dot" />
              <i />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
