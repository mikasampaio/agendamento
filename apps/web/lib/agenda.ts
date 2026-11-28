import type { AppointmentStatus } from './appointments';

export const STATUS_NAMES: Record<AppointmentStatus, string> = {
  CONFIRMED: 'Confirmado',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
  NO_SHOW: 'Não compareceu',
};

export const WARNING_NAMES = {
  SERVICE_INACTIVE: 'Serviço desativado',
  PROFESSIONAL_INACTIVE: 'Profissional desativado',
} as const;

/** Soma dias a uma data civil "AAAA-MM-DD" sem passar pelo fuso do navegador. */
export function addDays(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`);

  value.setUTCDate(value.getUTCDate() + days);

  return value.toISOString().slice(0, 10);
}

/** "domingo, 8 de novembro de 2026" para uma data civil. */
export function longDate(date: string) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full', timeZone: 'UTC' }).format(
    new Date(`${date}T12:00:00Z`),
  );
}

/** "08/11" para uma data civil. */
export function shortDate(date: string) {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

/** Horário local de um instante no fuso da unidade (nunca o do navegador). */
export function localClock(instant: string, timezone: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(instant));
}

export function customerName(item: {
  client: { name: string } | null;
  walkInContact: { name: string } | null;
}) {
  return item.client?.name ?? item.walkInContact?.name ?? 'Balcão';
}
