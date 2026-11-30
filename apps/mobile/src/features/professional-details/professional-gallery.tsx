import { StyleSheet, View } from 'react-native';
import { color, radius, spacing } from '../../theme';

/** Fora da escala (61:607): altura dos thumbs da galeria. */
const THUMB_HEIGHT = 64;

// shortcut: galeria em placeholder — a API não traz fotos ainda; sem o contador "+N" do Figma.
const THUMBS = ['a', 'b', 'c', 'd'];

/** Galeria do topo (61:607): quatro thumbs, mesmo tratamento de foto vazia do resto do app. */
export function ProfessionalGallery() {
  return (
    <View style={styles.gallery}>
      {THUMBS.map((key) => (
        <View key={key} style={styles.thumb} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  gallery: { flexDirection: 'row', gap: spacing.sm },
  thumb: {
    flex: 1,
    height: THUMB_HEIGHT,
    borderRadius: radius.md,
    backgroundColor: color.bg.muted,
  },
});
