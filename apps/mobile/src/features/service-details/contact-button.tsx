import type { LucideIcon } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';
import { color, radius } from '../../theme';

/** Fora da escala (38:463): botão redondo branco de 50 com ícone laranja (ligar e ver no mapa). */
const CONTACT_BUTTON_SIZE = 50;
const ICON_MD = 20;

export function ContactButton({
  icon: Icon,
  label,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.contact}
    >
      <Icon size={ICON_MD} color={color.text.brand} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  contact: {
    width: CONTACT_BUTTON_SIZE,
    height: CONTACT_BUTTON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: color.bg.surface,
  },
});
