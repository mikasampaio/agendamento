import { StyleSheet, Text, View } from 'react-native';
import { Price } from '../../components/price';
import { Button, Message, Sheet } from '../../components/ui';
import type { Appointment } from '../../services/appointments';
import { color, spacing, typography } from '../../theme';
import { SchedulePicker } from '../service-details';
import { useReschedule } from './use-reschedule';

/** Reagendar: datas e horários livres, valor total e confirmação, como na tela de serviços. */
export function RescheduleSheet({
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
  onConfirm: (startAt: string) => void;
  onClose: () => void;
}) {
  const { service } = appointment;
  const schedule = useReschedule(appointment, visible);

  return (
    <Sheet visible={visible} title="Reagendar" onClose={onClose}>
      <SchedulePicker
        days={schedule.days}
        date={schedule.date ?? undefined}
        startAt={schedule.startAt}
        slots={schedule.slots}
        dateLabel="Escolha a data"
        timeLabel="Escolha o horário"
        onChooseDate={schedule.onChooseDate}
        onChooseTime={schedule.onChooseTime}
        onRetry={schedule.onRetrySlots}
      />

      <View style={styles.total}>
        <Text style={[typography.labelMd, styles.secondary]}>Valor total</Text>
        <Price
          listPriceCents={service.listPriceCents}
          priceCents={service.priceCents}
          style={[typography.displayXs, styles.brand]}
        />
      </View>

      {!!message && <Message text={message} />}

      <Button
        title={busy ? 'Confirmando…' : 'Confirmar reagendamento'}
        disabled={busy || !schedule.slot}
        onPress={() => schedule.slot && onConfirm(schedule.slot.startAt)}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  secondary: { color: color.text.secondary },
  brand: { color: color.text.brand },
  total: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: color.border.default,
  },
});
