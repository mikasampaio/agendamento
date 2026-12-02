import { StyleSheet, Text, View } from 'react-native';
import { Price } from '../../components/price';
import { StatusBadge } from '../../components/ui';
import { endTime, longDate } from '../../lib/dates';
import type { Appointment } from '../../services/appointments';
import { color, radius, shadow, spacing, typography } from '../../theme';

/** Linha de resumo: rótulo à esquerda, valor à direita (estilo "Review Summary"). */
function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={[typography.bodySm, styles.secondary]}>{label}</Text>
      <Text style={[typography.labelMd, styles.primary, styles.value]}>{value}</Text>
    </View>
  );
}

/** Agendamento · Detalhes (110:832): resumo da reserva em lista rótulo/valor. */
export function AppointmentDetailView({ appointment }: { appointment: Appointment }) {
  const { service, professional, unit } = appointment;

  return (
    <View style={styles.listCard}>
      <View style={styles.row}>
        <Text style={[typography.bodySm, styles.secondary]}>Status</Text>
        <StatusBadge status={appointment.status} />
      </View>
      <Row label="Serviço" value={service.name} />
      <Row label="Profissional" value={professional.name} />
      <Row label="Data" value={longDate(appointment.localDate)} />
      <Row
        label="Horário"
        value={`${appointment.localTime} – ${endTime(appointment.localTime, service.durationMinutes)}`}
      />
      <Row label="Duração" value={`${service.durationMinutes} min`} />
      <Row label="Unidade" value={unit.name} />
      <Row label="Endereço" value={unit.address} />

      <View style={styles.divider} />

      <View style={styles.row}>
        <Text style={[typography.labelMd, styles.secondary]}>Valor total</Text>
        <Price
          listPriceCents={service.listPriceCents}
          priceCents={service.priceCents}
          style={[typography.displayXs, styles.brand]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  brand: { color: color.text.brand },
  listCard: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: color.bg.surface,
    ...shadow.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.lg,
  },
  value: { flex: 1, textAlign: 'right' },
  divider: { height: 1, backgroundColor: color.border.default },
});
