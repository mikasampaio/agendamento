export type MinuteInterval = { startMinute: number; endMinute: number };
export type OccupiedInterval = { startAt: Date; endAt: Date };

const datePattern = /^(\d{4})-(\d{2})-(\d{2})$/;
const timePattern = /^(\d{2}):(\d{2})$/;

export function parseDate(value: string) {
  const match = datePattern.exec(value);

  if (!match) return null;

  const [, year, month, day] = match;
  const instant = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));

  return instant.toISOString().slice(0, 10) === value ? instant : null;
}

export function timeToMinute(value: string) {
  const match = timePattern.exec(value);

  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2]);

  if (hour === 24 && minute === 0) return 1440;
  if (hour > 23 || minute > 59) return null;

  return hour * 60 + minute;
}

export function minuteToTime(value: number) {
  const hour = Math.floor(value / 60);
  const minute = value % 60;

  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export function overlaps(left: MinuteInterval, right: MinuteInterval) {
  return left.startMinute < right.endMinute && left.endMinute > right.startMinute;
}

export function validateIntervals(intervals: MinuteInterval[]) {
  const ordered = [...intervals].sort((left, right) => left.startMinute - right.startMinute);

  for (let index = 0; index < ordered.length; index++) {
    const current = ordered[index];

    if (
      current.startMinute < 0 ||
      current.endMinute > 1440 ||
      current.startMinute >= current.endMinute
    )
      return false;

    const previous = ordered[index - 1];

    if (previous && overlaps(previous, current)) return false;
  }

  return true;
}

export function isIntervalAvailable(input: {
  localInterval: MinuteInterval;
  startAt: Date;
  endAt: Date;
  schedule: MinuteInterval[];
  blocks: MinuteInterval[];
  reservations: OccupiedInterval[];
  /** Encaixe do gestor: ignora só o expediente semanal; bloqueios e conflitos continuam valendo. */
  ignoreSchedule?: boolean;
}) {
  if (!input.ignoreSchedule && !insideAny(input.localInterval, input.schedule)) return false;
  if (input.blocks.some((block) => overlaps(input.localInterval, block))) return false;

  return !input.reservations.some(
    (reservation) => input.startAt < reservation.endAt && input.endAt > reservation.startAt,
  );
}

function insideAny(interval: MinuteInterval, schedule: MinuteInterval[]) {
  return schedule.some(
    (working) =>
      interval.startMinute >= working.startMinute && interval.endMinute <= working.endMinute,
  );
}

function zonedParts(instant: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));

  return {
    year: Number(values.year),
    month: Number(values.month),
    day: Number(values.day),
    hour: Number(values.hour),
    minute: Number(values.minute),
    second: Number(values.second),
  };
}

export function localDate(instant: Date, timezone: string) {
  const parts = zonedParts(instant, timezone);

  return `${parts.year.toString().padStart(4, '0')}-${parts.month.toString().padStart(2, '0')}-${parts.day.toString().padStart(2, '0')}`;
}

export function localMinute(instant: Date, timezone: string) {
  const parts = zonedParts(instant, timezone);

  return parts.hour * 60 + parts.minute;
}

export function localDateTimeToUtc(date: string, minute: number, timezone: string) {
  const parsed = parseDate(date);

  if (!parsed || minute < 0 || minute > 1440) throw new Error('Data ou horário local inválido.');

  const target = Date.UTC(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate() + Math.floor(minute / 1440),
    Math.floor((minute % 1440) / 60),
    minute % 60,
  );
  let candidate = target;

  for (let attempt = 0; attempt < 3; attempt++) {
    const parts = zonedParts(new Date(candidate), timezone);
    const represented = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );

    candidate += target - represented;
  }

  const result = new Date(candidate);
  const expectedDate = minute === 1440 ? localDate(new Date(target), 'UTC') : date;
  const expectedMinute = minute === 1440 ? 0 : minute;

  if (
    localDate(result, timezone) !== expectedDate ||
    localMinute(result, timezone) !== expectedMinute
  )
    throw new Error('Horário local inexistente no fuso do estabelecimento.');

  return result;
}

export function calculateSlots(input: {
  date: string;
  timezone: string;
  durationMinutes: number;
  schedule: MinuteInterval[];
  blocks: MinuteInterval[];
  reservations: OccupiedInterval[];
  now: Date;
  minimumAdvanceMinutes: number;
  maximumAdvanceDays: number;
}) {
  const earliest = input.now.getTime() + input.minimumAdvanceMinutes * 60_000;
  const latest = input.now.getTime() + input.maximumAdvanceDays * 86_400_000;
  const slots: { startAt: string; endAt: string; localTime: string }[] = [];

  for (const interval of input.schedule) {
    const firstStart = Math.ceil(interval.startMinute / 15) * 15;

    for (
      let startMinute = firstStart;
      startMinute + input.durationMinutes <= interval.endMinute;
      startMinute += 15
    ) {
      const localInterval = { startMinute, endMinute: startMinute + input.durationMinutes };

      const startAt = localDateTimeToUtc(input.date, startMinute, input.timezone);
      const endAt = new Date(startAt.getTime() + input.durationMinutes * 60_000);

      if (startAt.getTime() < earliest || startAt.getTime() > latest) continue;
      if (
        !isIntervalAvailable({
          localInterval,
          startAt,
          endAt,
          schedule: input.schedule,
          blocks: input.blocks,
          reservations: input.reservations,
        })
      )
        continue;

      slots.push({
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
        localTime: minuteToTime(startMinute),
      });
    }
  }

  return slots;
}

export type ManagerSlotKind = 'SCHEDULE' | 'USUAL' | 'EXTRA';

/**
 * Horários para criação manual pelo gestor (encaixes/hora extra). Considera o dia inteiro em
 * passos de 15 minutos, respeitando bloqueios, conflitos e a janela de antecedência.
 * - SCHEDULE: dentro do expediente do dia.
 * - USUAL: dia de folga, mas dentro do horário habitual do profissional (`usual`).
 * - EXTRA: fora do expediente.
 */
export function calculateManagerSlots(input: {
  date: string;
  timezone: string;
  durationMinutes: number;
  schedule: MinuteInterval[];
  usual: MinuteInterval | null;
  blocks: MinuteInterval[];
  reservations: OccupiedInterval[];
  now: Date;
  minimumAdvanceMinutes: number;
  maximumAdvanceDays: number;
}) {
  const earliest = input.now.getTime() + input.minimumAdvanceMinutes * 60_000;
  const latest = input.now.getTime() + input.maximumAdvanceDays * 86_400_000;
  const dayOff = input.schedule.length === 0;
  const slots: { startAt: string; endAt: string; localTime: string; kind: ManagerSlotKind }[] = [];

  for (let startMinute = 0; startMinute + input.durationMinutes <= 1440; startMinute += 15) {
    const localInterval = { startMinute, endMinute: startMinute + input.durationMinutes };
    let startAt: Date;

    try {
      startAt = localDateTimeToUtc(input.date, startMinute, input.timezone);
    } catch {
      continue; // Horário local inexistente (mudança de horário de verão).
    }

    const endAt = new Date(startAt.getTime() + input.durationMinutes * 60_000);

    if (startAt.getTime() < earliest || startAt.getTime() > latest) continue;
    if (
      !isIntervalAvailable({
        localInterval,
        startAt,
        endAt,
        schedule: input.schedule,
        blocks: input.blocks,
        reservations: input.reservations,
        ignoreSchedule: true,
      })
    )
      continue;

    const kind: ManagerSlotKind = insideAny(localInterval, input.schedule)
      ? 'SCHEDULE'
      : dayOff && input.usual && insideAny(localInterval, [input.usual])
        ? 'USUAL'
        : 'EXTRA';

    slots.push({
      startAt: startAt.toISOString(),
      endAt: endAt.toISOString(),
      localTime: minuteToTime(startMinute),
      kind,
    });
  }

  return slots;
}

/** Horário habitual: do início mais cedo ao fim mais tarde do expediente semanal. */
export function usualHours(week: MinuteInterval[]): MinuteInterval | null {
  if (!week.length) return null;

  return {
    startMinute: Math.min(...week.map((interval) => interval.startMinute)),
    endMinute: Math.max(...week.map((interval) => interval.endMinute)),
  };
}
