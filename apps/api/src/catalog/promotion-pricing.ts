export type PromotionKind = 'PERCENT' | 'AMOUNT';

export type PromotionRule = { kind: PromotionKind; value: number };

export type Pricing = {
  /** Preço de tabela do serviço. */
  listPriceCents: number;
  /** Desconto aplicado (0 sem promoção). */
  discountCents: number;
  /** Valor cobrado: listPriceCents − discountCents, nunca negativo. */
  priceCents: number;
};

/**
 * Regra única de preço com promoção, usada no cálculo de horários e na confirmação.
 * Percentual arredonda o desconto para o centavo mais próximo (meio centavo arredonda para cima);
 * valor fixo é limitado ao preço, de modo que o serviço nunca fica negativo.
 */
export function applyPromotion(listPriceCents: number, promotion: PromotionRule | null): Pricing {
  if (!promotion) return { listPriceCents, discountCents: 0, priceCents: listPriceCents };

  const raw =
    promotion.kind === 'PERCENT'
      ? Math.round((listPriceCents * promotion.value) / 100)
      : promotion.value;
  const discountCents = Math.min(Math.max(raw, 0), listPriceCents);

  return { listPriceCents, discountCents, priceCents: listPriceCents - discountCents };
}
