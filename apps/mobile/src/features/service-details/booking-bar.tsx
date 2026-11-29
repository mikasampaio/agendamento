import { Calendar } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Price } from '../../components/price';
import { Button, Message } from '../../components/ui';
import { endTime, shortDate } from '../../lib/dates';
import { color, layout, radius, shadow, spacing, typography } from '../../theme';

const ICON_LG = 24;

/** Barra fixa de resumo e confirmação: entra, recupera tentativa incerta ou confirma a reserva. */
export function BookingBar({
  authenticated,
  booking,
  slot,
  date,
  durationMinutes,
  priceCents,
  canConfirm,
  onLayout,
  onConfirm,
  onRecover,
  onLogin,
}: {
  authenticated: boolean;
  booking: { busy: boolean; uncertain: boolean; message: string };
  slot?: { localTime: string };
  date?: string;
  durationMinutes?: number;
  priceCents: number;
  canConfirm: boolean;
  onLayout: (height: number) => void;
  onConfirm: () => void;
  onRecover: () => void;
  onLogin: () => void;
}) {
  const insets = useSafeAreaInsets();

  const summary =
    slot && date && durationMinutes
      ? `${shortDate(date)} · ${slot.localTime} – ${endTime(slot.localTime, durationMinutes)}`
      : 'Escolha data e horário';

  return (
    <View
      onLayout={(event) => onLayout(event.nativeEvent.layout.height)}
      style={[styles.bar, { paddingBottom: insets.bottom + spacing.xl }]}
    >
      {!!booking.message && <Message text={booking.message} />}

      <View style={styles.summary}>
        <View style={styles.summaryDate}>
          <Calendar size={ICON_LG} color={color.text.brand} />
          <Text style={[typography.labelMd, slot ? styles.primary : styles.placeholder]}>
            {summary}
          </Text>
        </View>
        <Price
          listPriceCents={priceCents}
          priceCents={priceCents}
          style={[typography.displayXs, styles.brand]}
        />
      </View>

      {!authenticated ? (
        <Button title="Entrar para agendar" variant="secondary" onPress={onLogin} />
      ) : booking.uncertain ? (
        <Button
          title={booking.busy ? 'Recuperando…' : 'Recuperar tentativa sem duplicar'}
          variant="secondary"
          disabled={booking.busy}
          onPress={onRecover}
        />
      ) : (
        <Button
          title={booking.busy ? 'Confirmando…' : 'Confirmar agendamento'}
          variant="secondary"
          disabled={!canConfirm || booking.busy}
          onPress={onConfirm}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: spacing.lg,
    paddingTop: spacing.md,
    paddingHorizontal: layout.screenMargin,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: color.bg.surface,
    ...shadow.lg,
  },
  primary: { color: color.text.primary },
  placeholder: { color: color.text.secondary },
  brand: { color: color.text.brand },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  summaryDate: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
