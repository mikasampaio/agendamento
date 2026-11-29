import { Check, Clock, Plus } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { color, typography } from '../../theme';
import { Price } from '../price';
import { ICON_SM, ICON_XS, Photo, ROUND_SM, RoundIcon, styles } from './shared';

/** Card Serviço lateral (9:30): listas nos detalhes. `selected` aplica borda laranja e check. */
export function ServiceRow({
  name,
  durationMinutes,
  listPriceCents,
  priceCents,
  imageUrl,
  selected,
  onPress,
  accessibilityHint,
}: {
  name: string;
  durationMinutes: number;
  listPriceCents: number;
  priceCents: number;
  imageUrl?: string;
  selected?: boolean;
  onPress: () => void;
  accessibilityHint?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${durationMinutes} minutos`}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[styles.row, selected && styles.rowSelected]}
    >
      <Photo imageUrl={imageUrl} style={styles.rowPhoto} />
      <View style={styles.rowInfo}>
        <Text style={[typography.labelLg, styles.primary]} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.rowFooter}>
          <View style={styles.rowMeta}>
            <Price
              listPriceCents={listPriceCents}
              priceCents={priceCents}
              style={[typography.labelMd, styles.brand]}
            />
            <View style={styles.inline}>
              <Clock size={ICON_XS} color={color.text.muted} />
              <Text style={[typography.bodyXs, styles.primary]}>{durationMinutes} min</Text>
            </View>
          </View>
          <RoundIcon icon={selected ? Check : Plus} size={ROUND_SM} iconSize={ICON_SM} />
        </View>
      </View>
    </Pressable>
  );
}
