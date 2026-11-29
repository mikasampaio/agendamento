import type { Promotion } from '../services/catalog';

/**
 * Apenas exibição. O valor cobrado é calculado pela API na confirmação, com a mesma regra:
 * percentual arredonda o desconto ao centavo; valor fixo nunca passa do preço.
 */
export function promotionPrice(listPriceCents: number, promotion: Promotion) {
  const raw =
    promotion.kind === 'PERCENT'
      ? Math.round((listPriceCents * promotion.value) / 100)
      : promotion.value;

  return listPriceCents - Math.min(Math.max(raw, 0), listPriceCents);
}

/** Promoção vigente em `today` (data civil da barbearia, vinda da API — nunca do aparelho). */
export function activePromotion(promotions: readonly Promotion[] | undefined, today: string) {
  return (
    promotions?.find((promotion) => promotion.startDate <= today && today <= promotion.endDate) ??
    null
  );
}

/** Preço exibido para atendimentos em `today`: com a promoção vigente, se houver. */
export function priceOn(
  service: { priceCents: number; promotions: readonly Promotion[] },
  today: string,
) {
  const promotion = activePromotion(service.promotions, today);

  return promotion ? promotionPrice(service.priceCents, promotion) : service.priceCents;
}

/** Menor preço do dia entre os serviços habilitados do profissional ("a partir de"). */
export function fromPrice(
  serviceIds: readonly string[],
  services: readonly ({ id: string } & Parameters<typeof priceOn>[0])[],
  today: string,
) {
  const prices = services
    .filter((service) => serviceIds.includes(service.id))
    .map((service) => priceOn(service, today));

  return prices.length ? Math.min(...prices) : undefined;
}

const short = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

/** "20% de desconto de 10/11 a 15/11" / "R$ 10,00 de desconto em 20/11". */
export function describePromotion(promotion: Promotion, money: (cents: number) => string) {
  const discount = promotion.kind === 'PERCENT' ? `${promotion.value}%` : money(promotion.value);
  const period =
    promotion.startDate === promotion.endDate
      ? `em ${short(promotion.startDate)}`
      : `de ${short(promotion.startDate)} a ${short(promotion.endDate)}`;

  return `${discount} de desconto ${period}`;
}
