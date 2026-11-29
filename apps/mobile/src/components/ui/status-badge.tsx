import { Text, View } from 'react-native';
import type { Appointment } from '../../services/appointments';
import { color, typography } from '../../theme';
import { styles } from './styles';

const statusBadges: Record<
  Appointment['status'],
  { label: string; background: string; text: string }
> = {
  CONFIRMED: {
    label: 'Confirmado',
    background: color.feedback.successBg,
    text: color.feedback.successText,
  },
  COMPLETED: { label: 'Concluído', background: color.bg.muted, text: color.text.secondary },
  CANCELLED: {
    label: 'Cancelado',
    background: color.feedback.errorBg,
    text: color.feedback.errorText,
  },
  NO_SHOW: {
    label: 'Não compareceu',
    background: color.feedback.warningBg,
    text: color.feedback.warningText,
  },
};

/** Badge Status (8:53). */
export function StatusBadge({ status }: { status: Appointment['status'] }) {
  const badge = statusBadges[status];

  return (
    <View style={[styles.badge, { backgroundColor: badge.background }]}>
      <Text style={[typography.labelSm, { color: badge.text }]}>{badge.label}</Text>
    </View>
  );
}
