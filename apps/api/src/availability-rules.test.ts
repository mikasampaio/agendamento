import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  calculateManagerSlots,
  calculateSlots,
  localDate,
  localDateTimeToUtc,
  usualHours,
} from './availability/availability-rules';

const base = {
  date: '2026-10-26',
  timezone: 'America/Sao_Paulo',
  blocks: [],
  reservations: [],
  now: new Date('2026-10-25T10:00:00.000Z'),
  minimumAdvanceMinutes: 60,
  maximumAdvanceDays: 30,
};

test('serviço de 45 minutos não cabe em intervalo de 30 minutos', () => {
  const slots = calculateSlots({
    ...base,
    durationMinutes: 45,
    schedule: [{ startMinute: 9 * 60, endMinute: 9 * 60 + 30 }],
  });

  assert.deepEqual(slots, []);
});

test('atendimento não atravessa almoço nem fechamento', () => {
  const slots = calculateSlots({
    ...base,
    durationMinutes: 45,
    schedule: [
      { startMinute: 9 * 60, endMinute: 12 * 60 },
      { startMinute: 13 * 60, endMinute: 18 * 60 },
    ],
  });

  assert.equal(
    slots.some(({ localTime }) => localTime === '11:30'),
    false,
  );
  assert.equal(
    slots.some(({ localTime }) => localTime === '17:30'),
    false,
  );
  assert.equal(
    slots.some(({ localTime }) => localTime === '13:00'),
    true,
  );
});

test('atendimento pode começar no fim de outra reserva', () => {
  const occupiedStart = localDateTimeToUtc(base.date, 9 * 60, base.timezone);
  const occupiedEnd = localDateTimeToUtc(base.date, 9 * 60 + 45, base.timezone);
  const slots = calculateSlots({
    ...base,
    durationMinutes: 45,
    schedule: [{ startMinute: 9 * 60, endMinute: 12 * 60 }],
    reservations: [{ startAt: occupiedStart, endAt: occupiedEnd }],
  });

  assert.equal(
    slots.some(({ localTime }) => localTime === '09:30'),
    false,
  );
  assert.equal(
    slots.some(({ localTime }) => localTime === '09:45'),
    true,
  );
});

test('aplica antecedência mínima e janela máxima de forma inclusiva', () => {
  const now = new Date('2026-10-26T11:00:00.000Z'); // 08:00 no estabelecimento
  const minimum = calculateSlots({
    ...base,
    now,
    durationMinutes: 15,
    schedule: [{ startMinute: 8 * 60, endMinute: 10 * 60 }],
  });

  assert.deepEqual(
    minimum.map(({ localTime }) => localTime),
    ['09:00', '09:15', '09:30', '09:45'],
  );

  const outside = calculateSlots({
    ...base,
    date: '2026-11-26',
    now,
    durationMinutes: 15,
    schedule: [{ startMinute: 9 * 60, endMinute: 10 * 60 }],
  });

  assert.deepEqual(outside, []);
});

test('converte o horário civil do estabelecimento sem usar o fuso do dispositivo', () => {
  const instant = localDateTimeToUtc('2026-10-26', 9 * 60, 'America/Sao_Paulo');

  assert.equal(instant.toISOString(), '2026-10-26T12:00:00.000Z');
  assert.equal(localDate(instant, 'America/Sao_Paulo'), '2026-10-26');
});

test('gestor: encaixes fora do expediente respeitam bloqueios, conflitos e antecedência', () => {
  const now = new Date('2026-10-26T09:00:00.000Z'); // 06:00 em São Paulo
  const base = {
    date: '2026-10-26',
    timezone: 'America/Sao_Paulo',
    durationMinutes: 30,
    usual: null,
    now,
    minimumAdvanceMinutes: 60,
    maximumAdvanceDays: 30,
  };
  const slots = calculateManagerSlots({
    ...base,
    schedule: [{ startMinute: 9 * 60, endMinute: 12 * 60 }],
    blocks: [{ startMinute: 13 * 60, endMinute: 14 * 60 }],
    reservations: [
      {
        startAt: new Date('2026-10-26T18:00:00.000Z'),
        endAt: new Date('2026-10-26T18:30:00.000Z'),
      },
    ],
  });
  const byTime = Object.fromEntries(slots.map((slot) => [slot.localTime, slot.kind]));

  assert.equal(byTime['06:45'], undefined, 'antes da antecedência mínima');
  assert.equal(byTime['07:00'], 'EXTRA');
  assert.equal(byTime['09:00'], 'SCHEDULE');
  assert.equal(byTime['11:30'], 'SCHEDULE');
  assert.equal(byTime['11:45'], 'EXTRA', 'atravessa o fim do expediente');
  assert.equal(byTime['13:15'], undefined, 'bloqueio continua valendo');
  assert.equal(byTime['15:00'], undefined, 'conflito com reserva');
  assert.equal(byTime['23:30'], 'EXTRA');
  assert.equal(byTime['23:45'], undefined, 'não cabe no dia');
});

test('gestor: em dia de folga, horário habitual vem marcado como USUAL', () => {
  const usual = usualHours([
    { startMinute: 9 * 60, endMinute: 12 * 60 },
    { startMinute: 13 * 60, endMinute: 18 * 60 },
  ]);

  assert.deepEqual(usual, { startMinute: 9 * 60, endMinute: 18 * 60 });
  assert.equal(usualHours([]), null);

  const slots = calculateManagerSlots({
    date: '2026-10-25',
    timezone: 'America/Sao_Paulo',
    durationMinutes: 30,
    schedule: [],
    usual,
    blocks: [],
    reservations: [],
    now: new Date('2026-10-24T09:00:00.000Z'),
    minimumAdvanceMinutes: 60,
    maximumAdvanceDays: 30,
  });
  const byTime = Object.fromEntries(slots.map((slot) => [slot.localTime, slot.kind]));

  assert.equal(byTime['08:45'], 'EXTRA');
  assert.equal(byTime['09:00'], 'USUAL');
  assert.equal(byTime['17:30'], 'USUAL');
  assert.equal(byTime['17:45'], 'EXTRA');
});
