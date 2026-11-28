import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyPromotion } from './catalog/promotion-pricing';

test('sem promoção mantém o preço de tabela', () => {
  assert.deepEqual(applyPromotion(4500, null), {
    listPriceCents: 4500,
    discountCents: 0,
    priceCents: 4500,
  });
});

test('percentual arredonda o desconto para o centavo mais próximo', () => {
  assert.deepEqual(applyPromotion(4500, { kind: 'PERCENT', value: 20 }), {
    listPriceCents: 4500,
    discountCents: 900,
    priceCents: 3600,
  });
  // 15% de R$ 33,33 = 499,95 centavos → 500.
  assert.equal(applyPromotion(3333, { kind: 'PERCENT', value: 15 }).discountCents, 500);
  assert.equal(applyPromotion(4500, { kind: 'PERCENT', value: 100 }).priceCents, 0);
});

test('valor fixo nunca deixa o preço negativo', () => {
  assert.equal(applyPromotion(4500, { kind: 'AMOUNT', value: 1000 }).priceCents, 3500);
  assert.deepEqual(applyPromotion(4500, { kind: 'AMOUNT', value: 9000 }), {
    listPriceCents: 4500,
    discountCents: 4500,
    priceCents: 0,
  });
});
