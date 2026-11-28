/** Teto do `priceCents` aceito pela API (inteiro de 32 bits). */
export const MAX_PRICE_CENTS = 2_147_483_647;

const formatter = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/**
 * Converte o texto digitado em centavos, lendo os dígitos da direita para a esquerda
 * (como em maquininhas): "4" → 4, "45" → 45, "4500" → 4500 (R$ 45,00).
 */
export function centsFromInput(value: string) {
  const digits = value.replace(/\D/g, '').replace(/^0+/, '');

  if (!digits) return 0;

  return Math.min(Number(digits.slice(0, 10)), MAX_PRICE_CENTS);
}

/** Valor exibido no campo: "R$ 45,00". */
export function formatCents(cents: number) {
  // Intl usa espaço não separável após "R$"; normaliza para o espaço comum ao editar.
  return formatter.format(cents / 100).replace(/\u00a0/g, ' ');
}
