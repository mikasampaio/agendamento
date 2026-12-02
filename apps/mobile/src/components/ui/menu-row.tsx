import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Pressable, Text } from 'react-native';
import { color, typography } from '../../theme';
import { styles } from './styles';

const ICON = 20;
const CHEVRON = 18;

/** Linha de menu (ícone + rótulo + seta); `destructive` tinge de erro e omite a seta. */
export function MenuRow({
  icon: Icon,
  label,
  onPress,
  destructive = false,
  disabled = false,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  destructive?: boolean;
  disabled?: boolean;
}) {
  const tint = destructive ? color.feedback.error : color.text.primary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
    >
      <Icon size={ICON} color={tint} />
      <Text style={[typography.bodyMd, { flex: 1, color: tint }]}>{label}</Text>
      {!destructive && <ChevronRight size={CHEVRON} color={color.text.muted} />}
    </Pressable>
  );
}
