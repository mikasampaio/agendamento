import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Calendar, MapPin } from 'lucide-react-native';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Confirmado from '../../assets/shapes/confirmado.svg';
import { Button, Message, Skeleton } from '../../src/components/ui';
import { endTime, longDate } from '../../src/lib/dates';
import { firstName } from '../../src/lib/text';
import { appointmentDetail } from '../../src/services/appointments';
import { useSession } from '../../src/session';
import { color, layout, radius, spacing, typography } from '../../src/theme';

/** Medidas fixas do Figma (39:524): selo e distância do topo. */
const SEAL_SIZE = 140;
const TOP_SPACE = 120;
const ICON_LG = 24;

/** Reserva confirmada: dados vêm da reserva gravada, com a fotografia da unidade. */
export default function AppointmentConfirmed() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { client, status } = useSession();
  const query = useQuery({
    queryKey: ['appointment', id],
    enabled: status === 'authenticated',
    queryFn: () => appointmentDetail(client, id),
  });
  const appointment = query.data;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + TOP_SPACE, paddingBottom: insets.bottom + spacing['3xl'] },
        ]}
      >
        <Confirmado width={SEAL_SIZE} height={SEAL_SIZE} />

        <View style={styles.heading}>
          <Text accessibilityRole="header" style={[typography.displaySm, styles.primary]}>
            Reserva confirmada!
          </Text>
          {appointment && (
            <Text style={[typography.bodyMd, styles.secondary, styles.center]}>
              {appointment.service.name} com {firstName(appointment.professional.name)}. Te
              esperamos lá!
            </Text>
          )}
        </View>

        {query.isPending && status === 'authenticated' && (
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Carregando reserva"
            style={styles.card}
          >
            <Skeleton height={20} width="85%" />
            <Skeleton height={20} width="70%" />
          </View>
        )}

        {query.isError && (
          <View style={styles.notice}>
            <Message text={query.error.message} />
            <Button
              title="Tentar novamente"
              variant="outline"
              size="md"
              disabled={query.isFetching}
              onPress={() => void query.refetch()}
            />
          </View>
        )}

        {appointment && (
          <>
            <View style={styles.card}>
              <View style={styles.line}>
                <Calendar size={ICON_LG} color={color.text.brand} />
                <Text style={[typography.labelMd, styles.primary, styles.flex]}>
                  {longDate(appointment.localDate)} · {appointment.localTime} –{' '}
                  {endTime(appointment.localTime, appointment.service.durationMinutes)}
                </Text>
              </View>
              <View style={styles.line}>
                <MapPin size={ICON_LG} color={color.text.brand} />
                <Text style={[typography.labelMd, styles.primary, styles.flex]}>
                  {appointment.unit.name} · {appointment.unit.address}
                </Text>
              </View>
            </View>
            <Text style={[typography.bodyXs, styles.muted, styles.center]}>
              Precisou mudar? Cancele ou reagende até 2 horas antes, direto em Minhas reservas.
            </Text>
          </>
        )}

        <View style={styles.spacer} />

        <View style={styles.actions}>
          <Button title="Ver minhas reservas" onPress={() => router.replace('/appointments')} />
          <Button
            title="Voltar ao início"
            variant="ghost"
            onPress={() => router.replace('/')}
            style={styles.hug}
          />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.default },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    gap: spacing.xl,
    paddingHorizontal: layout.screenMargin,
  },
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  muted: { color: color.text.muted },
  center: { textAlign: 'center' },
  flex: { flex: 1 },
  heading: { alignItems: 'center', gap: spacing.sm },
  notice: { alignSelf: 'stretch', gap: spacing.sm },
  card: {
    alignSelf: 'stretch',
    gap: spacing.md + spacing['2xs'],
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: color.bg.muted,
  },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm + spacing['2xs'] },
  spacer: { flex: 1 },
  hug: { alignSelf: 'center' },
  actions: { alignSelf: 'stretch', gap: spacing.xl },
});
