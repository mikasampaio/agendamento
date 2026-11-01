import assert from 'node:assert/strict';
import { test } from 'node:test';
import { availabilityRequest, CATALOG_CHANGED, catalogRequest } from './catalog';

test('salvar catálogo/expediente invalida consumidores; leitura e falha não anunciam sucesso', async () => {
  const originalFetch = globalThis.fetch;
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const events = new EventTarget();
  let changes = 0;
  events.addEventListener(CATALOG_CHANGED, () => {
    changes++;
  });
  Object.defineProperty(globalThis, 'window', { value: events, configurable: true });
  let fail = false;
  globalThis.fetch = (async () =>
    Response.json(fail ? { message: 'Conflito' } : {}, {
      status: fail ? 409 : 200,
    })) as typeof fetch;
  try {
    await catalogRequest('services');
    assert.equal(changes, 0);
    await catalogRequest('services', {}, 'POST');
    assert.equal(changes, 1);
    await availabilityRequest('professional-id', {}, 'PUT');
    assert.equal(changes, 2);
    fail = true;
    await assert.rejects(catalogRequest('services', {}, 'POST'));
    assert.equal(changes, 2);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
