import { ChevronLeft, type LucideIcon } from 'lucide-react-native';
import { Pressable } from 'react-native';
import { color, spacing } from '../../theme';
import { styles } from './styles';

const ICON_LG = 20;

/** Botão redondo branco de 40 com ícone (voltar e ações sobre a foto). */
export function IconButton({
  icon: Icon = ChevronLeft,
  label,
  onPress,
}: {
  icon?: LucideIcon;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={spacing.xs}
      onPress={onPress}
      style={styles.iconButton}
    >
      <Icon size={ICON_LG} color={color.text.primary} />
    </Pressable>
  );
}
