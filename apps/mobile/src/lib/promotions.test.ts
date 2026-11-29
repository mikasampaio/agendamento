import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  activePromotion,
  describePromotion,
  fromPrice,
  priceOn,
  promotionPrice,
} from './promotions';

const money = (cents: number) => `R$ ${(cents / 100).toFixed(2).replace('.', ',')}`;
const percent = {
  kind: 'PERCENT',
  value: 20,
  startDate: '2026-11-10',
  endDate: '2026-11-15',
} as const;
const amount = {
  kind: 'AMOUNT',
  value: 1000,
  startDate: '2026-11-20',
  endDate: '2026-11-20',
} as const;

test('preço exibido segue a regra da API', () => {
  assert.equal(promotionPrice(4500, percent), 3600);
  assert.equal(promotionPrice(500, amount), 0);
});

test('promoção vigente usa a data civil informada pela API', () => {
  assert.equal(activePromotion([amount, percent], '2026-11-10'), percent);
  assert.equal(activePromotion([amount, percent], '2026-11-16'), null);
  assert.equal(activePromotion(undefined, '2026-11-10'), null);
});

test('descreve desconto e período', () => {
  assert.equal(describePromotion(percent, money), '20% de desconto de 10/11 a 15/11');
  assert.equal(describePromotion(amount, money), 'R$ 10,00 de desconto em 20/11');
});

test('priceOn e fromPrice usam a promoção vigente na data civil e ignoram serviços fora da lista', () => {
  const cut = { id: 'cut', priceCents: 5000, promotions: [percent] };
  const beard = { id: 'beard', priceCents: 4500, promotions: [] };
  const other = { id: 'other', priceCents: 1000, promotions: [] };

  assert.equal(priceOn(cut, '2026-11-12'), 4000);
  assert.equal(priceOn(cut, '2026-11-16'), 5000);
  assert.equal(fromPrice(['cut', 'beard'], [cut, beard, other], '2026-11-12'), 4000);
  assert.equal(fromPrice(['cut', 'beard'], [cut, beard, other], '2026-11-16'), 4500);
  assert.equal(fromPrice(['missing'], [cut], '2026-11-12'), undefined);
});
