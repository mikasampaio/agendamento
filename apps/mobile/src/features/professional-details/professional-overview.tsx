import { Clock, MapPin, Scissors } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { color, radius, spacing, typography } from '../../theme';

/** Fora da escala (61:606): ícones de 16 do cabeçalho. */
const ICON_SM = 16;

/**
 * Cabeçalho do perfil (61:613/617/622): nome, endereço da unidade e uma faixa de estatísticas
 * derivadas dos serviços (duração e preço). Avaliação/horário do Figma ficam de fora: sem dados.
 */
export function ProfessionalOverview({
  name,
  address,
  priceRange,
  durationRange,
  openNow,
}: {
  name: string;
  address: string;
  priceRange?: string;
  durationRange?: string;
  openNow?: boolean;
}) {
  return (
    <>
      <View style={styles.title}>
        <Text accessibilityRole="header" style={[typography.h2, styles.primary, styles.name]}>
          {name}
        </Text>
        {openNow !== undefined && (
          <View style={[styles.badge, openNow ? styles.badgeOpen : styles.badgeClosed]}>
            <Text style={[typography.labelSm, openNow ? styles.openText : styles.closedText]}>
              {openNow ? 'Aberto agora' : 'Fechado agora'}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.address}>
        <MapPin size={ICON_SM} color={color.text.muted} style={{ marginTop: spacing.xs }} />
        <Text style={[typography.bodySm, styles.secondary, styles.addressText]}>{address}</Text>
      </View>

      {(durationRange || priceRange) && (
        <View style={styles.meta}>
          {durationRange && (
            <View style={styles.metaItem}>
              <Clock size={ICON_SM} color={color.text.muted} />
              <Text style={[typography.labelSm, styles.primary]}>{durationRange}</Text>
            </View>
          )}
          {priceRange && (
            <View style={styles.metaItem}>
              <Scissors size={ICON_SM} color={color.text.muted} />
              <Text style={[typography.labelSm, styles.primary]}>{priceRange}</Text>
            </View>
          )}
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  name: { flexShrink: 1 },
  badge: {
    paddingHorizontal: spacing.sm + spacing['2xs'],
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  badgeOpen: { backgroundColor: color.feedback.successBg },
  badgeClosed: { backgroundColor: color.bg.muted },
  openText: { color: color.feedback.successText },
  closedText: { color: color.text.secondary },
  address: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs + spacing['2xs'] },
  addressText: { flex: 1 },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md + spacing['2xs'],
    borderRadius: radius.lg,
    backgroundColor: color.bg.surface,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + spacing['2xs'] },
});
