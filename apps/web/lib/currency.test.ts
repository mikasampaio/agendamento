import assert from 'node:assert/strict';
import { test } from 'node:test';
import { centsFromInput, formatCents, MAX_PRICE_CENTS } from './currency';

test('lê os dígitos como centavos, da direita para a esquerda', () => {
  assert.equal(centsFromInput(''), 0);
  assert.equal(centsFromInput('4'), 4);
  assert.equal(centsFromInput('45'), 45);
  assert.equal(centsFromInput('4500'), 4500);
  assert.equal(centsFromInput('R$ 45,00'), 4500);
  assert.equal(centsFromInput('R$ 45,005'), 45005);
  assert.equal(centsFromInput('R$ 0,0'), 0);
});

test('respeita o teto inteiro aceito pela API', () => {
  assert.equal(centsFromInput('99999999999999'), MAX_PRICE_CENTS);
});

test('formata centavos em reais', () => {
  assert.equal(formatCents(0), 'R$ 0,00');
  assert.equal(formatCents(4500), 'R$ 45,00');
  assert.equal(formatCents(123456), 'R$ 1.234,56');
});
