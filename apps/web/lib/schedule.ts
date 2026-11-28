import type { TimeInterval } from './catalog';

/** Segunda a domingo, na ordem exibida pelo painel (0 = domingo, como na API). */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export const WEEKDAY_LABELS = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
] as const;

export const BUSINESS_DAYS = [1, 2, 3, 4, 5] as const;

export const DEFAULT_INTERVAL: TimeInterval = { start: '09:00', end: '18:00' };

const STEP_MINUTES = 15;

export function toMinutes(time: string) {
  const [hours, minutes] = time.split(':').map(Number);

  return hours * 60 + minutes;
}

export function fromMinutes(total: number) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Horários em passos de 15 minutos. Início vai de 00:00 a 23:45 e término de 00:15 a 24:00.
 * Um valor salvo fora da grade continua disponível para não ser trocado sem querer.
 */
export function timeOptions(kind: 'start' | 'end', current?: string) {
  const first = kind === 'start' ? 0 : STEP_MINUTES;
  const last = kind === 'start' ? 24 * 60 - STEP_MINUTES : 24 * 60;
  const options: string[] = [];

  for (let minute = first; minute <= last; minute += STEP_MINUTES)
    options.push(fromMinutes(minute));

  if (current && !options.includes(current)) {
    options.push(current);
    options.sort((a, b) => toMinutes(a) - toMinutes(b));
  }

  return options;
}

/** Mensagem do problema do intervalo `index`, considerando os demais intervalos do mesmo dia. */
export function intervalProblem(intervals: readonly TimeInterval[], index: number) {
  const interval = intervals[index];

  if (!interval.start || !interval.end) return 'Informe início e término.';

  if (toMinutes(interval.end) <= toMinutes(interval.start))
    return 'O término deve ser depois do início.';

  const overlaps = intervals.some(
    (other, otherIndex) =>
      otherIndex !== index &&
      toMinutes(interval.start) < toMinutes(other.end) &&
      toMinutes(other.start) < toMinutes(interval.end),
  );

  return overlaps ? 'Este intervalo se sobrepõe a outro do mesmo dia.' : undefined;
}

/** Sugestão para um novo intervalo: uma hora logo após o último término, ou o padrão. */
export function nextInterval(intervals: readonly TimeInterval[]): TimeInterval {
  if (!intervals.length) return { ...DEFAULT_INTERVAL };

  const lastEnd = Math.max(...intervals.map((interval) => toMinutes(interval.end)));
  const start = Math.min(lastEnd + 60, 24 * 60 - 60);

  return { start: fromMinutes(start), end: fromMinutes(start + 60) };
}
