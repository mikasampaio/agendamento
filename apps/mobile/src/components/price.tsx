import { type StyleProp, Text, type TextStyle } from 'react-native';
import { money } from '../services/catalog';
import { color, typography } from '../theme';

/** Preço com promoção: original riscado + valor com desconto. Leitores de tela ouvem "De … por …". */
export function Price({
  listPriceCents,
  priceCents,
  suffix = '',
  style,
}: {
  listPriceCents: number;
  priceCents: number;
  suffix?: string;
  style?: StyleProp<TextStyle>;
}) {
  if (priceCents >= listPriceCents)
    return (
      <Text style={style}>
        {money(priceCents)}
        {suffix}
      </Text>
    );

  return (
    <Text
      style={style}
      accessibilityLabel={`De ${money(listPriceCents)} por ${money(priceCents)}${suffix}`}
    >
      <Text
        style={{
          textDecorationLine: 'line-through',
          color: color.text.muted,
          // Valor cortado menor que o promocional, independentemente do tamanho do pai.
          fontSize: typography.bodyXs.fontSize,
          lineHeight: typography.bodyXs.lineHeight,
        }}
      >
        {money(listPriceCents)}
      </Text>{' '}
      <Text style={{ color: color.text.brand }}>{money(priceCents)}</Text>
      {suffix}
    </Text>
  );
}
