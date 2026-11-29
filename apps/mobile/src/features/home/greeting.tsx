import { StyleSheet, Text, View } from 'react-native';
import { firstName } from '../../lib/text';
import { color, spacing, typography } from '../../theme';

/** Saudação da Home: primeiro nome do cliente (ou genérico) e chamada para agendar. */
export function Greeting({ name }: { name?: string }) {
  return (
    <View style={styles.greeting}>
      <Text accessibilityRole="header" style={[typography.displaySm, styles.primary]}>
        {name ? `Olá, ${firstName(name)} 👋` : 'Olá 👋'}
      </Text>
      <Text style={[typography.bodySm, styles.secondary]}>Bora garantir seu próximo corte?</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  greeting: { gap: spacing['2xs'] },
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
});
