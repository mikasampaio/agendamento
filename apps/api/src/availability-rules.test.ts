import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculateSlots, localDate, localDateTimeToUtc } from './availability/availability-rules';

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
