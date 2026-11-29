import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import FotoFlor from '../../../assets/shapes/foto-flor.svg';
import { Button } from '../../components/ui';
import { color, radius, spacing, typography } from '../../theme';

/** Fora da escala: flor do hero (Figma). */
const HERO_FLOWER_SIZE = 104;

/** Banner de destaque da Home, com chamada para ver os profissionais. */
export function Hero() {
  return (
    <View style={styles.hero}>
      <View style={styles.heroText}>
        <Text style={[typography.displayHero, styles.accent]}>
          Cortes clássicos,{'\n'}visual moderno
        </Text>
        <Button
          title="Agendar agora"
          size="md"
          onPress={() => router.push('/professionals')}
          style={styles.heroButton}
        />
      </View>
      <FotoFlor width={HERO_FLOWER_SIZE} height={HERO_FLOWER_SIZE} />
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg + spacing.xs,
    paddingLeft: spacing.lg + spacing.xs,
    paddingRight: spacing.lg,
    overflow: 'hidden',
    borderRadius: radius.xl,
    backgroundColor: color.bg.inverse,
  },
  heroText: { flex: 1, gap: spacing.md + spacing['2xs'] },
  heroButton: { alignSelf: 'flex-start' },
  accent: { color: color.text.accent },
});
