import { Calendar, Eye } from 'lucide-react-native';
import { Text, View } from 'react-native';
import AvatarFlor from '../../../assets/shapes/avatar-flor.svg';
import { shortDate } from '../../lib/dates';
import type { Appointment } from '../../services/appointments';
import { typography } from '../../theme';
import { Button } from '../ui';
import { FLOWER_SIZE, initials, styles } from './shared';

/** Destaque da próxima reserva (41:551): fundo verde, horário grande e Avatar Flor. */
export function NextAppointmentCard({
  appointment,
  onDetails,
  onReschedule,
}: {
  appointment: Appointment;
  onDetails: () => void;
  onReschedule: () => void;
}) {
  return (
    <View style={styles.next}>
      <Text style={[typography.labelMd, styles.accent]}>{shortDate(appointment.localDate)}</Text>
      <View style={styles.appointmentBody}>
        <View style={styles.nextText}>
          <Text style={[typography.displayTime, styles.accent]}>{appointment.localTime}</Text>
          <Text style={[typography.bodySm, styles.inverse]} numberOfLines={2}>
            {appointment.service.name} · com {appointment.professional.name} ·{' '}
            {appointment.unit.name}
          </Text>
        </View>
        <View style={styles.flower}>
          <AvatarFlor width={FLOWER_SIZE} height={FLOWER_SIZE} style={styles.flowerShape} />
          <Text style={styles.flowerText}>{initials(appointment.professional.name)}</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Button
          title="Ver detalhes"
          size="md"
          variant="highlight"
          icon={Eye}
          onPress={onDetails}
          style={styles.flex}
        />
        <Button
          title="Reagendar"
          size="md"
          variant="inverseGhost"
          icon={Calendar}
          onPress={onReschedule}
        />
      </View>
    </View>
  );
}
