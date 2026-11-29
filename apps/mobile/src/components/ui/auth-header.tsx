import { ChevronLeft } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import { color, spacing, typography } from '../../theme';
import { goBack } from './go-back';
import { styles } from './styles';

const ICON_NAV = 24;

/** Cabeçalho de Recuperar senha (74:830) e Criar conta (13:71): voltar + título H2. */
export function AuthHeader({ title }: { title: string }) {
  return (
    <View style={styles.authHeader}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Voltar"
        hitSlop={spacing.md}
        onPress={goBack}
      >
        <ChevronLeft size={ICON_NAV} color={color.text.primary} />
      </Pressable>
      <Text accessibilityRole="header" style={[typography.h2, { color: color.text.primary }]}>
        {title}
      </Text>
    </View>
  );
}
