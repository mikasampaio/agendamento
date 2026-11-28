import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, customerName, localClock, longDate, shortDate } from './agenda';

test('navega por datas civis sem depender do fuso do navegador', () => {
  assert.equal(addDays('2026-11-08', 1), '2026-11-09');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(shortDate('2026-11-08'), '08/11');
  assert.equal(longDate('2026-11-08'), 'domingo, 8 de novembro de 2026');
});

test('formata horário no fuso da unidade', () => {
  assert.equal(localClock('2026-11-08T12:30:00.000Z', 'America/Sao_Paulo'), '09:30');
  assert.equal(localClock('2026-11-08T12:30:00.000Z', 'America/Manaus'), '08:30');
});

test('nome do cliente: conta, balcão ou genérico', () => {
  assert.equal(customerName({ client: { name: 'Ana' }, walkInContact: null }), 'Ana');
  assert.equal(customerName({ client: null, walkInContact: { name: 'João' } }), 'João');
  assert.equal(customerName({ client: null, walkInContact: null }), 'Balcão');
});
