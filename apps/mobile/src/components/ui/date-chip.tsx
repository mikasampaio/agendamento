import { Pressable, Text, View } from 'react-native';
import { color, typography } from '../../theme';
import { styles } from './styles';

/** Chip Data (26:89): dia da semana acima do dia do mês. */
export function DateChip({
  weekday,
  day,
  onPress,
  selected,
  disabled,
  accessibilityLabel,
}: {
  weekday: string;
  day: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  accessibilityLabel: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.dateChip, selected && styles.chipSelected]}
    >
      <Text
        style={[
          typography.labelSm,
          {
            color: selected
              ? color.text.onBrand
              : disabled
                ? color.text.disabled
                : color.text.secondary,
          },
        ]}
      >
        {weekday}
      </Text>
      <View style={[styles.dateChipDay, disabled && { backgroundColor: color.action.disabled }]}>
        <Text
          style={[
            typography.labelLg,
            { color: disabled ? color.text.disabled : color.text.primary },
          ]}
        >
          {day}
        </Text>
      </View>
    </Pressable>
  );
}
