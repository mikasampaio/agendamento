import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstName, matchesSearch } from './text';

test('matchesSearch ignora acentos, caixa e espaços nas pontas', () => {
  assert.ok(matchesSearch('Barba completa', 'barba'));
  assert.ok(matchesSearch('Degradê', ' DEGRADE '));
  assert.ok(matchesSearch('Corte clássico', ''));
  assert.equal(matchesSearch('Sobrancelha', 'corte'), false);
});

test('firstName usa a primeira palavra do nome', () => {
  assert.equal(firstName('  Rafael Souza '), 'Rafael');
});
