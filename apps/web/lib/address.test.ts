import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatPostalCode, lookupPostalCode, PostalCodeNotFoundError } from './address';

async function withFetch(response: Response | Error, run: (urls: string[]) => Promise<void>) {
  const original = globalThis.fetch;
  const urls: string[] = [];

  globalThis.fetch = (async (url) => {
    urls.push(String(url));

    if (response instanceof Error) throw response;

    return response;
  }) as typeof fetch;

  try {
    await run(urls);
  } finally {
    globalThis.fetch = original;
  }
}

test('formata CEP progressivamente e descarta excesso', () => {
  assert.equal(formatPostalCode(''), '');
  assert.equal(formatPostalCode('01001'), '01001');
  assert.equal(formatPostalCode('010010'), '01001-0');
  assert.equal(formatPostalCode('01001-000999'), '01001-000');
  assert.equal(formatPostalCode('a01b001c000'), '01001-000');
});

test('converte resposta do ViaCEP para os campos do formulário', async () => {
  const body = {
    cep: '01001-000',
    logradouro: 'Praça da Sé',
    complemento: 'lado ímpar',
    bairro: 'Sé',
    localidade: 'São Paulo',
    uf: 'SP',
  };

  await withFetch(Response.json(body), async (urls) => {
    assert.deepEqual(await lookupPostalCode('01001-000'), {
      street: 'Praça da Sé',
      neighborhood: 'Sé',
      city: 'São Paulo',
      state: 'SP',
    });
    assert.deepEqual(urls, ['https://viacep.com.br/ws/01001000/json/']);
  });
});

test('CEP inexistente ou inválido resulta em erro específico', async () => {
  for (const erro of [true, 'true']) {
    await withFetch(Response.json({ erro }), async () => {
      await assert.rejects(lookupPostalCode('99999999'), PostalCodeNotFoundError);
    });
  }

  await withFetch(new Response('', { status: 400 }), async () => {
    await assert.rejects(lookupPostalCode('99999999'), PostalCodeNotFoundError);
  });

  await assert.rejects(lookupPostalCode('0100'), PostalCodeNotFoundError);
});

test('falha de rede orienta preenchimento manual', async () => {
  await withFetch(new TypeError('offline'), async () => {
    await assert.rejects(lookupPostalCode('01001000'), (error: unknown) => {
      assert.ok(!(error instanceof PostalCodeNotFoundError));
      assert.match((error as Error).message, /manualmente/);

      return true;
    });
  });
});
