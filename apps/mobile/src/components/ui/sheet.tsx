import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, layout, radius, spacing, typography } from '../../theme';

// Scrim do backdrop: neutral900 a 45% (fora da escala; o tema não tem token de scrim).
const SCRIM = 'rgba(26, 25, 22, 0.45)';
const GRABBER_WIDTH = 36;

/** Bottom sheet sobre scrim: fecha no toque fora ou no gesto de voltar do Android. */
export function Sheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fechar"
          style={styles.backdrop}
          onPress={onClose}
        />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.xl }]}>
          <View style={styles.grabber} />
          <Text accessibilityRole="header" style={[typography.h3, styles.title]}>
            {title}
          </Text>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: SCRIM },
  sheet: {
    gap: spacing.lg,
    paddingTop: spacing.md,
    paddingHorizontal: layout.screenMargin,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: color.bg.surface,
  },
  grabber: {
    alignSelf: 'center',
    width: GRABBER_WIDTH,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: color.border.strong,
  },
  title: { color: color.text.primary },
});
