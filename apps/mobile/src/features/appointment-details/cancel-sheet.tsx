import { StyleSheet, Text, View } from 'react-native';
import { Button, Message, Sheet } from '../../components/ui';
import { shortDate } from '../../lib/dates';
import type { Appointment } from '../../services/appointments';
import { color, spacing, typography } from '../../theme';

/** Confirmação de cancelamento: só a pergunta e as ações, sem motivo. */
export function CancelSheet({
  appointment,
  visible,
  busy,
  message,
  onConfirm,
  onClose,
}: {
  appointment: Appointment;
  visible: boolean;
  busy: boolean;
  message: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet visible={visible} title="Cancelar reserva" onClose={onClose}>
      <Text style={[typography.bodyMd, styles.body]}>
        Tem certeza que deseja cancelar {appointment.service.name} em{' '}
        {shortDate(appointment.localDate)} às {appointment.localTime}? O horário será liberado.
      </Text>

      {!!message && <Message text={message} />}

      <View style={styles.actions}>
        <Button
          title={busy ? 'Cancelando…' : 'Sim, cancelar reserva'}
          variant="destructive"
          disabled={busy}
          onPress={onConfirm}
        />
        <Button title="Voltar" variant="ghost" disabled={busy} onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  body: { color: color.text.secondary },
  actions: { gap: spacing.sm },
});
