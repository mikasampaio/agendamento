import type { Promotion } from './catalog';
import { formatCents } from './currency';

/**
 * Apenas exibição no painel. O valor cobrado é calculado pela API na confirmação, com a mesma
 * regra: percentual arredonda o desconto ao centavo; valor fixo nunca passa do preço.
 */
export function promotionPrice(listPriceCents: number, promotion: Promotion) {
  const raw =
    promotion.kind === 'PERCENT'
      ? Math.round((listPriceCents * promotion.value) / 100)
      : promotion.value;

  return listPriceCents - Math.min(Math.max(raw, 0), listPriceCents);
}

/** "20% de desconto" ou "R$ 10,00 de desconto". */
export function describeDiscount(promotion: Promotion) {
  return promotion.kind === 'PERCENT'
    ? `${promotion.value}% de desconto`
    : `${formatCents(promotion.value)} de desconto`;
}

/** "10/11" ou "10/11 a 15/11" (datas civis, sem conversão de fuso). */
export function describePeriod(promotion: Promotion) {
  const short = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

  return promotion.startDate === promotion.endDate
    ? short(promotion.startDate)
    : `${short(promotion.startDate)} a ${short(promotion.endDate)}`;
}

export type PromotionStatus = 'active' | 'scheduled' | 'ended';

/** Situação em relação a `today` (data civil da unidade, vinda da API). */
export function promotionStatus(promotion: Promotion, today: string): PromotionStatus {
  if (promotion.endDate < today) return 'ended';

  return promotion.startDate <= today ? 'active' : 'scheduled';
}

export function activePromotion<T extends Promotion>(
  promotions: readonly T[] | undefined,
  today: string,
) {
  return promotions?.find((promotion) => promotionStatus(promotion, today) === 'active') ?? null;
}
