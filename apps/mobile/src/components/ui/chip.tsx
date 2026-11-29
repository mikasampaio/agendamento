import { Pressable, Text, View } from 'react-native';
import { color, typography } from '../../theme';
import { styles } from './styles';

/** Chip Categoria (35:84) e Chip Horário (8:35). Só o horário tem estado indisponível. */
export function Chip({
  label,
  onPress,
  selected,
  disabled,
  variant = 'category',
  accessibilityLabel,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  variant?: 'category' | 'time';
  accessibilityLabel?: string;
}) {
  const textColor = selected
    ? color.text.onBrand
    : disabled
      ? color.text.disabled
      : variant === 'time'
        ? color.text.primary
        : color.text.secondary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected: !!selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.chip,
        selected ? styles.chipSelected : disabled ? styles.chipDisabled : styles.chipDefault,
      ]}
    >
      {disabled && (
        <>
          <View style={[styles.chipStrike, { transform: [{ rotate: '-15deg' }] }]} />
          <View style={[styles.chipStrike, { transform: [{ rotate: '15deg' }] }]} />
        </>
      )}
      <Text
        style={[
          selected || variant === 'time' ? typography.labelMd : typography.bodySm,
          { color: textColor },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
