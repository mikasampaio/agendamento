import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  activePromotion,
  describeDiscount,
  describePeriod,
  promotionPrice,
  promotionStatus,
} from './promotions';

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
  assert.equal(promotionPrice(3333, { ...percent, value: 15 }), 2833);
  assert.equal(promotionPrice(4500, amount), 3500);
  assert.equal(promotionPrice(500, amount), 0);
});

test('descreve desconto e período em datas civis', () => {
  assert.equal(describeDiscount(percent), '20% de desconto');
  assert.equal(describeDiscount(amount), 'R$ 10,00 de desconto');
  assert.equal(describePeriod(percent), '10/11 a 15/11');
  assert.equal(describePeriod(amount), '20/11');
});

test('situação considera início e fim inclusivos', () => {
  assert.equal(promotionStatus(percent, '2026-11-09'), 'scheduled');
  assert.equal(promotionStatus(percent, '2026-11-10'), 'active');
  assert.equal(promotionStatus(percent, '2026-11-15'), 'active');
  assert.equal(promotionStatus(percent, '2026-11-16'), 'ended');
  assert.equal(activePromotion([amount, percent], '2026-11-12'), percent);
  assert.equal(activePromotion([amount, percent], '2026-11-18'), null);
});
