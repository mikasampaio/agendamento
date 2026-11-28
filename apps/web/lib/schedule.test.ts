import assert from 'node:assert/strict';
import { test } from 'node:test';
import { intervalProblem, nextInterval, timeOptions } from './schedule';

test('opções de horário seguem passos de 15 minutos e limites de início/término', () => {
  const start = timeOptions('start');
  const end = timeOptions('end');

  assert.equal(start.length, 96);
  assert.equal(start[0], '00:00');
  assert.equal(start.at(-1), '23:45');
  assert.equal(end[0], '00:15');
  assert.equal(end.at(-1), '24:00');
});

test('valor salvo fora da grade é preservado em ordem', () => {
  const options = timeOptions('start', '09:10');

  assert.equal(options.length, 97);
  assert.deepEqual(options.slice(36, 39), ['09:00', '09:10', '09:15']);
});

test('aponta término anterior ao início e sobreposição no mesmo dia', () => {
  assert.equal(intervalProblem([{ start: '09:00', end: '12:00' }], 0), undefined);
  assert.match(intervalProblem([{ start: '12:00', end: '12:00' }], 0) ?? '', /depois do início/);

  const overlapping = [
    { start: '09:00', end: '12:00' },
    { start: '11:45', end: '13:00' },
  ];

  assert.match(intervalProblem(overlapping, 1) ?? '', /sobrepõe/);

  const consecutive = [
    { start: '09:00', end: '12:00' },
    { start: '12:00', end: '13:00' },
  ];

  assert.equal(intervalProblem(consecutive, 1), undefined);
});

test('novo intervalo começa uma hora após o último término', () => {
  assert.deepEqual(nextInterval([]), { start: '09:00', end: '18:00' });
  assert.deepEqual(nextInterval([{ start: '09:00', end: '12:00' }]), {
    start: '13:00',
    end: '14:00',
  });
  assert.deepEqual(nextInterval([{ start: '20:00', end: '23:30' }]), {
    start: '23:00',
    end: '24:00',
  });
});
