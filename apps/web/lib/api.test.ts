import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, api, isSessionError } from './api';

test('painel trata JSON interrompido como resultado incerto e conserva a chave no envio', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = (async (_url, options) => {
    assert.equal(new Headers(options?.headers).get('Idempotency-Key'), 'same-key');
    assert.equal(options?.credentials, 'include');
    assert.ok(options?.signal);

    return new Response('{"id":', { status: 201 });
  }) as typeof fetch;
  try {
    await assert.rejects(
      api('/management/appointments', {}, 'POST', { 'Idempotency-Key': 'same-key' }),
      (error: unknown) => error instanceof ApiError && error.status === 0,
    );
  } finally {
    globalThis.fetch = original;
  }
});

test('painel preserva status de erro HTTP mesmo com corpo inválido', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = (async () => new Response('invalid-json', { status: 409 })) as typeof fetch;
  try {
    await assert.rejects(
      api('/management/appointments', {}, 'POST'),
      (error: unknown) => error instanceof ApiError && error.status === 409,
    );
  } finally {
    globalThis.fetch = original;
  }
});

test('demo somente leitura não é tratada como sessão expirada', () => {
  assert.equal(
    isSessionError(new ApiError(403, 'Somente leitura', { code: 'DEMO_READ_ONLY' })),
    false,
  );
  assert.equal(isSessionError(new ApiError(401, 'Expirada')), true);
  assert.equal(isSessionError(new ApiError(403, 'Sem permissão')), true);
});
