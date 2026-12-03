import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Calendar, ChevronLeft } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, goBack, Message, Skeleton } from '../../src/components/ui';
import {
  AppointmentDetailView,
  CancelSheet,
  RescheduleSheet,
} from '../../src/features/appointment-details';
import {
  type Appointment,
  appointmentDetail,
  changeAppointment,
} from '../../src/services/appointments';
import { ApiError } from '../../src/services/session-client';
import { useSession } from '../../src/session';
import { color, layout, radius, shadow, spacing, typography } from '../../src/theme';

const BACK_ICON = 24;

export default function AppointmentDetails() {
  const { id, created, action } = useLocalSearchParams<{
    id: string;
    created?: string;
    action?: 'cancel' | 'reschedule';
  }>();
  const insets = useSafeAreaInsets();
  const { client, status, user, message: sessionMessage } = useSession();
  const running = useRef(false);
  const generation = useRef(0);
  const scope = useRef('');
  const currentId = useRef(id);
  currentId.current = id;
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'cancel' | 'reschedule' | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(created === 'true' ? 'Agendamento confirmado.' : '');

  useEffect(() => {
    if (status === 'error' || status === 'loading') return;
    const next = `${user?.id ?? ''}:${id}`;
    if (scope.current !== next) {
      scope.current = next;
      setMode(action === 'cancel' || action === 'reschedule' ? action : null);
    }
  }, [id, user?.id, status, action]);

  const load = useCallback(async () => {
    const version = ++generation.current;
    if (status !== 'authenticated') {
      setAppointment(null);
      setLoading(false);

      return;
    }

    setLoading(true);

    try {
      const result = await appointmentDetail(client, id);
      if (version === generation.current) {
        setAppointment(result);
        return true;
      }
      return false;
    } catch (error) {
      if (version !== generation.current) return;
      setAppointment(null);
      setMessage(error instanceof Error ? error.message : 'Não foi possível carregar.');
      return false;
    } finally {
      if (version === generation.current) setLoading(false);
    }
  }, [client, id, status]);

  useFocusEffect(
    useCallback(() => {
      void load();

      return () => {
        generation.current++;
      };
    }, [load]),
  );

  async function run(action: () => Promise<void>) {
    if (running.current) return;

    running.current = true;
    setBusy(true);
    setMessage('');

    try {
      await action();
    } catch (error) {
      const uncertain = !(error instanceof ApiError) || error.status === 0 || error.status >= 500;
      const text = error instanceof Error ? error.message : 'Não foi possível alterar.';
      setMessage(
        uncertain ? `${text} Recupere a tentativa antes de iniciar outra alteração.` : text,
      );
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  async function confirm(startAt?: string) {
    if (!appointment || !mode || (mode === 'reschedule' && !startAt)) return;

    const result = await changeAppointment(client, {
      id,
      action: mode,
      body: mode === 'reschedule' ? { startAt } : {},
    });

    if (currentId.current !== result.id) return;
    setAppointment(result);
    const refreshed = await load();
    setMode(null);
    setMessage(
      `${mode === 'cancel' ? 'Agendamento cancelado. O horário foi liberado.' : 'Reagendamento confirmado.'}${refreshed ? '' : ' Tente atualizar os detalhes novamente.'}`,
    );
  }

  function open(next: 'cancel' | 'reschedule') {
    setMessage('');
    setMode(next);
  }

  const changeable = appointment?.status === 'CONFIRMED' && status === 'authenticated';

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.xl, paddingBottom: spacing['3xl'] },
        ]}
      >
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            hitSlop={spacing.md}
            onPress={goBack}
          >
            <ChevronLeft size={BACK_ICON} color={color.text.primary} />
          </Pressable>
          <Text accessibilityRole="header" style={[typography.h2, styles.primary]}>
            Detalhes da reserva
          </Text>
        </View>

        {status !== 'authenticated' && status !== 'error' && (
          <Button
            title="Entre para consultar"
            variant="outline"
            onPress={() => router.push('/login')}
          />
        )}

        {loading && (
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Carregando agendamento"
            style={styles.loading}
          >
            <Skeleton height={180} round={radius.lg} />
            <Skeleton height={16} width="80%" />
            <Skeleton height={16} width="60%" />
          </View>
        )}

        {status === 'error' && (
          <View style={styles.notice}>
            <Message text={sessionMessage} />
            <Button
              title="Verificar sessão novamente"
              variant="outline"
              onPress={() => void client.restore()}
            />
          </View>
        )}

        {status === 'authenticated' && !appointment && !loading && (
          <Button title="Tentar carregar detalhes novamente" onPress={() => void load()} />
        )}

        {appointment && status === 'authenticated' && (
          <>
            <AppointmentDetailView appointment={appointment} />

            <CancelSheet
              appointment={appointment}
              visible={mode === 'cancel'}
              busy={busy}
              message={message}
              onConfirm={() => void run(() => confirm())}
              onClose={() => setMode(null)}
            />

            <RescheduleSheet
              appointment={appointment}
              visible={mode === 'reschedule'}
              busy={busy}
              message={message}
              onConfirm={(startAt) => void run(() => confirm(startAt))}
              onClose={() => setMode(null)}
            />
          </>
        )}

        <Message text={message} />
      </ScrollView>

      {changeable && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
          <Text style={[typography.bodyXs, styles.secondary]}>
            Cancelamentos e reagendamentos são liberados até 2 horas antes do horário.
          </Text>
          <Button
            title="Reagendar"
            icon={Calendar}
            disabled={busy}
            onPress={() => open('reschedule')}
          />
          <Button
            title="Cancelar reserva"
            variant="destructiveGhost"
            size="md"
            disabled={busy}
            onPress={() => open('cancel')}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.default },
  scroll: { flex: 1 },
  content: { flexGrow: 1, gap: spacing.xl, paddingHorizontal: layout.screenMargin },
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  loading: { gap: spacing.lg },
  notice: { gap: spacing.sm },
  footer: {
    gap: spacing.sm,
    paddingTop: spacing.md,
    paddingHorizontal: layout.screenMargin,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: color.bg.surface,
    ...shadow.lg,
  },
});
