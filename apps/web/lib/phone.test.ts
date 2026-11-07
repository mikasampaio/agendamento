import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatPhone, isCompletePhone, phoneDigits } from './phone';

test('formata telefone progressivamente enquanto o usuário digita', () => {
  assert.equal(formatPhone(''), '');
  assert.equal(formatPhone('1'), '(1');
  assert.equal(formatPhone('11'), '(11');
  assert.equal(formatPhone('119'), '(11) 9');
  assert.equal(formatPhone('119999'), '(11) 9999');
  assert.equal(formatPhone('1199990'), '(11) 9999-0');
});

test('diferencia fixo com 10 dígitos e celular com 11 dígitos', () => {
  assert.equal(formatPhone('1133334444'), '(11) 3333-4444');
  assert.equal(formatPhone('11999990000'), '(11) 99999-0000');
});

test('ignora caracteres não numéricos, excesso de dígitos e DDI 55', () => {
  assert.equal(formatPhone('11a9999b90000'), '(11) 99999-0000');
  assert.equal(formatPhone('119999900001234'), '(11) 99999-0000');
  assert.equal(phoneDigits('+55 (11) 99999-0000'), '11999990000');
});

test('aceita somente DDD com número completo', () => {
  assert.equal(isCompletePhone('(11) 9999-000'), false);
  assert.equal(isCompletePhone('(11) 3333-4444'), true);
  assert.equal(isCompletePhone('(11) 99999-0000'), true);
});
