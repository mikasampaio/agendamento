import assert from 'node:assert/strict';
import { test } from 'node:test';
import { civilDays, endTime, longDate, shortDate, weekdayName } from './dates';

test('shortDate formata a data civil sem depender do fuso do processo', () => {
  assert.equal(shortDate('2026-11-16'), 'Seg, 16 nov');
  assert.equal(shortDate('2026-11-21'), 'Sáb, 21 nov');
  assert.equal(shortDate('2027-01-03'), 'Dom, 3 jan');
});

test('longDate escreve dia da semana e mês por extenso', () => {
  assert.equal(longDate('2026-11-16'), 'Segunda, 16 de novembro');
  assert.equal(longDate('2027-03-06'), 'Sábado, 6 de março');
});

test('weekdayName usa o dia da semana por extenso com "-feira" quando há', () => {
  assert.equal(weekdayName('2026-11-16'), 'Segunda-feira');
  assert.equal(weekdayName('2026-11-21'), 'Sábado');
  assert.equal(weekdayName('2027-01-03'), 'Domingo');
});

test('civilDays inclui as duas pontas e atravessa a virada do mês', () => {
  const days = civilDays('2026-11-29', '2026-12-01');

  assert.deepEqual(days, [
    { date: '2026-11-29', weekday: 'DOM', day: '29', month: 'nov' },
    { date: '2026-11-30', weekday: 'SEG', day: '30', month: 'nov' },
    { date: '2026-12-01', weekday: 'TER', day: '1', month: 'dez' },
  ]);
  assert.equal(civilDays('2026-11-16', '2026-12-16').length, 31);
});

test('endTime soma a duração ao horário de início', () => {
  assert.equal(endTime('15:00', 30), '15:30');
  assert.equal(endTime('09:45', 75), '11:00');
});
