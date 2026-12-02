export const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const LONG_WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const LONG_MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];
const DAY_MS = 86_400_000;

// Datas civis (AAAA-MM-DD) da API viram meia-noite UTC: nada depende do fuso do aparelho.
const civil = (civilDate: string) => new Date(`${civilDate}T00:00:00Z`);

/** "Seg, 16 nov" a partir da data civil da API (AAAA-MM-DD), sem usar o fuso do aparelho. */
export function shortDate(civilDate: string) {
  const date = civil(civilDate);

  return `${WEEKDAYS[date.getUTCDay()]}, ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}

/** "Segunda, 16 de novembro". */
export function longDate(civilDate: string) {
  const date = civil(civilDate);

  return `${LONG_WEEKDAYS[date.getUTCDay()]}, ${date.getUTCDate()} de ${LONG_MONTHS[date.getUTCMonth()]}`;
}

const WEEKDAY_NAMES = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];

/** "Segunda-feira" a partir da data civil, sem usar o fuso do aparelho. */
export function weekdayName(civilDate: string) {
  return WEEKDAY_NAMES[civil(civilDate).getUTCDay()];
}

/** Dias civis de `from` a `to`, inclusivos, com o rótulo do Chip Data ("SEG", "16") e o mês ("nov"). */
export function civilDays(from: string, to: string) {
  const days: { date: string; weekday: string; day: string; month: string }[] = [];

  for (let time = civil(from).getTime(); time <= civil(to).getTime(); time += DAY_MS) {
    const date = new Date(time);

    days.push({
      date: date.toISOString().slice(0, 10),
      weekday: WEEKDAYS[date.getUTCDay()].toUpperCase(),
      day: String(date.getUTCDate()),
      month: MONTHS[date.getUTCMonth()],
    });
  }

  return days;
}

/** Horário local final ("15:30") somando a duração ao `localTime` de início da API. */
export function endTime(localTime: string, durationMinutes: number) {
  const [hours, minutes] = localTime.split(':').map(Number);
  const total = (hours * 60 + minutes + durationMinutes) % (24 * 60);

  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
