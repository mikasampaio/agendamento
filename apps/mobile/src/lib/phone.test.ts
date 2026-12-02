import assert from 'node:assert/strict';
import { test } from 'node:test';
import { maskPhone, phoneDigits } from './phone';

test('maskPhone formata progressivamente celular e fixo', () => {
  assert.equal(maskPhone(''), '');
  assert.equal(maskPhone('16'), '(16');
  assert.equal(maskPhone('1699'), '(16) 99');
  assert.equal(maskPhone('16999990000'), '(16) 99999-0000');
  assert.equal(maskPhone('1633330000'), '(16) 3333-0000');
});

test('maskPhone descarta DDI 55 e limita a 11 dígitos', () => {
  assert.equal(maskPhone('5516999990000'), '(16) 99999-0000');
  assert.equal(phoneDigits('+55 (16) 99999-0000'), '16999990000');
  assert.equal(phoneDigits('169999900009999'), '16999990000');
});
