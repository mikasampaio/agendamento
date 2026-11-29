import type { LucideIcon } from 'lucide-react-native';
import { Pressable, type StyleProp, Text, type ViewStyle } from 'react-native';
import { borderWidth, color, typography } from '../../theme';
import { styles } from './styles';

const ICON_MD = 18;
const ICON_LG = 20;

export type ButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'destructive'
  | 'destructiveOutline'
  | 'destructiveGhost'
  | 'highlight'
  | 'inverseGhost'
  | 'accentGhost';

const buttonColors: Record<
  ButtonVariant,
  { background?: string; pressed: string; border?: string; text: string }
> = {
  primary: {
    background: color.action.primary,
    pressed: color.action.primaryPressed,
    text: color.text.onBrand,
  },
  secondary: {
    background: color.action.secondary,
    pressed: color.action.secondaryHover,
    text: color.text.inverse,
  },
  outline: { pressed: color.bg.brandSoft, border: color.border.brand, text: color.text.brand },
  ghost: { pressed: color.bg.brandSoft, text: color.text.brand },
  destructive: {
    background: color.feedback.error,
    pressed: color.feedback.errorText,
    text: color.text.onBrand,
  },
  destructiveOutline: {
    pressed: color.feedback.errorBg,
    border: color.feedback.error,
    text: color.feedback.error,
  },
  /** Ghost com texto de erro, como o "Cancelar" do Card Reserva. */
  destructiveGhost: { pressed: color.feedback.errorBg, text: color.feedback.error },
  /** Sobre o fundo verde (destaque de Minhas reservas): creme e ghost branco. */
  highlight: {
    background: color.bg.highlight,
    pressed: color.bg.brandSoft,
    text: color.text.primary,
  },
  inverseGhost: { pressed: color.action.secondary, text: color.text.inverse },
  accentGhost: { pressed: color.action.secondary, text: color.text.accent },
};

/** Button do Figma (7:78): pill, LG 56 / MD 44, ícone opcional à esquerda. */
export function Button({
  title,
  onPress,
  disabled,
  selected,
  variant = 'primary',
  size = 'lg',
  icon: Icon,
  style,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
  variant?: ButtonVariant;
  size?: 'lg' | 'md';
  icon?: LucideIcon;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = buttonColors[variant];
  const textColor = disabled ? color.text.disabled : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        size === 'md' ? styles.buttonMd : styles.buttonLg,
        {
          backgroundColor: disabled
            ? colors.background && color.action.disabled
            : pressed
              ? colors.pressed
              : colors.background,
        },
        colors.border && {
          borderWidth: variant === 'outline' ? borderWidth.thick : borderWidth.thin,
          borderColor: disabled ? color.border.disabled : colors.border,
        },
        style,
      ]}
    >
      {Icon && <Icon size={size === 'md' ? ICON_MD : ICON_LG} color={textColor} />}
      <Text style={[size === 'md' ? typography.labelMd : typography.labelLg, { color: textColor }]}>
        {title}
      </Text>
    </Pressable>
  );
}
