import { Check, MapPin } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { color, typography } from '../../theme';
import { ICON_SM, ICON_XS, ROUND_SM, RoundIcon, styles } from './shared';

/** Unidade da rede na escolha de unidade: nome, endereço e marcação da escolhida. */
export function UnitRow({
  name,
  address,
  selected,
  onPress,
}: {
  name: string;
  address: string;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${address}`}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[styles.row, styles.unitRow, selected && styles.rowSelected]}
    >
      <View style={styles.rowInfo}>
        <Text style={[typography.labelLg, styles.primary]} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.inline}>
          <MapPin size={ICON_XS} color={color.text.muted} />
          <Text style={[typography.bodyXs, styles.secondary, styles.flex]} numberOfLines={2}>
            {address}
          </Text>
        </View>
      </View>
      {selected && <RoundIcon icon={Check} size={ROUND_SM} iconSize={ICON_SM} />}
    </Pressable>
  );
}
