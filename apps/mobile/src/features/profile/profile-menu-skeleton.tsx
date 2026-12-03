import { StyleSheet, View } from 'react-native';
import { Skeleton } from '../../components/ui';
import { borderWidth, color, radius, shadow, spacing } from '../../theme';

const AVATAR_SIZE = 72;

/** Esqueleto do ProfileMenu: cabeçalho da conta e grupos de ações. */
export function ProfileMenuSkeleton() {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Carregando perfil"
      style={styles.container}
    >
      <View style={styles.header}>
        <Skeleton width={AVATAR_SIZE} height={AVATAR_SIZE} round={radius.full} />
        <Skeleton width={160} height={18} />
        <Skeleton width={200} height={13} />
      </View>

      <View style={styles.card}>
        <Row />
        <View style={styles.divider} />
        <Row />
        <View style={styles.divider} />
        <Row />
      </View>

      <View style={styles.card}>
        <Row />
      </View>
    </View>
  );
}

function Row() {
  return (
    <View style={styles.row}>
      <Skeleton width={20} height={20} round={radius.full} />
      <Skeleton width="45%" height={14} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl },
  header: { alignItems: 'center', gap: spacing.md },
  card: {
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...shadow.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
  divider: { height: borderWidth.hairline, backgroundColor: color.border.default },
});
