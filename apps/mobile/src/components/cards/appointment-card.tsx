import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { shortDate } from '../../lib/dates';
import type { Appointment } from '../../services/appointments';
import { money } from '../../services/catalog';
import { spacing, typography } from '../../theme';
import { Button, StatusBadge } from '../ui';
import { initials, styles } from './shared';

/** Card Reserva (39:135): Próxima com detalhes/cancelar; Histórico com status e agendar novamente. */
export function AppointmentCard({
  appointment,
  variant,
  onDetails,
  onCancel,
  onBookAgain,
}: {
  appointment: Appointment;
  variant: 'upcoming' | 'history';
  onDetails?: () => void;
  /** Ausente quando a reserva já não pode ser cancelada pelo cliente. */
  onCancel?: () => void;
  onBookAgain?: () => void;
}) {
  const history = variant === 'history';
  const when = `${shortDate(appointment.localDate)} · ${appointment.localTime}`;

  let actions: ReactNode = null;

  if (history && onBookAgain)
    actions = <Button title="Agendar novamente" size="md" onPress={onBookAgain} />;
  else if (!history && onDetails)
    actions = (
      <View style={styles.actions}>
        <Button title="Ver detalhes" size="md" onPress={onDetails} style={styles.flex} />
        {onCancel && (
          <Button title="Cancelar" size="md" variant="destructiveGhost" onPress={onCancel} />
        )}
      </View>
    );

  return (
    <View style={[styles.appointment, { gap: history ? spacing.md : spacing.lg }]}>
      <View style={styles.between}>
        {history && <StatusBadge status={appointment.status} />}
        <Text style={[typography.labelMd, styles.primary]}>{when}</Text>
      </View>
      <View style={styles.appointmentBody}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(appointment.professional.name)}</Text>
        </View>
        <View style={styles.appointmentText}>
          <Text style={[typography.h4, styles.primary]} numberOfLines={1}>
            {appointment.service.name}
          </Text>
          <Text style={[typography.bodySm, styles.secondary]} numberOfLines={1}>
            com {appointment.professional.name} · {appointment.unit.name}
          </Text>
        </View>
        <Text style={[typography.displayPrice, styles.primary]}>
          {money(appointment.service.priceCents)}
        </Text>
      </View>
      {actions}
    </View>
  );
}
