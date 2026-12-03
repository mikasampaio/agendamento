import { router, useFocusEffect } from 'expo-router';
import { CalendarPlus, WifiOff } from 'lucide-react-native';
import { useCallback, useRef, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  AppointmentCard,
  AppointmentCardSkeleton,
  NextAppointmentCard,
  NextAppointmentCardSkeleton,
} from '../../src/components/cards';
import { StateView } from '../../src/components/state-view';
import { BOTTOM_NAV_SPACE, Button, Message, Segmented } from '../../src/components/ui';
import {
  type Appointment,
  hasPendingAppointment,
  hasPendingAppointmentChange,
  listAppointments,
  recoverAppointment,
  recoverAppointmentChange,
} from '../../src/services/appointments';
import { useSession } from '../../src/session';
import { color, layout, radius, spacing, typography } from '../../src/theme';

type Scope = 'upcoming' | 'history';

const scopes: { value: Scope; label: string }[] = [
  { value: 'upcoming', label: 'Próximas' },
  { value: 'history', label: 'Histórico' },
];

const details = (id: string, action?: 'cancel' | 'reschedule') =>
  router.push({ pathname: '/appointments/[id]', params: action ? { id, action } : { id } });

/** Minhas reservas (39:576): próxima em destaque, demais em Card Reserva e histórico com status. */
export default function Appointments() {
  const insets = useSafeAreaInsets();
  const { client, status, message: sessionMessage } = useSession();
  const [scope, setScope] = useState<Scope>('upcoming');
  const [upcoming, setUpcoming] = useState<Appointment[]>([]);
  const [history, setHistory] = useState<Appointment[]>([]);
  const sequence = useRef(0);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pendingChange, setPendingChange] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const redirected = useRef(false);

  const load = useCallback(
    async (clearMessage = true) => {
      const version = ++sequence.current;
      if (status !== 'authenticated') {
        setUpcoming([]);
        setHistory([]);
        setPending(false);
        setPendingChange(false);
        setLoaded(false);
        setLoading(false);

        return;
      }

      setLoading(true);
      // Esconde a lista anterior: pode ser de outra conta se a sessão mudou fora desta tela.
      setLoaded(false);
      if (clearMessage) setMessage('');

      try {
        const [hasPending, hasChange] = await Promise.all([
          hasPendingAppointment(),
          hasPendingAppointmentChange(),
        ]);
        if (version !== sequence.current) return;
        setPending(hasPending);
        setPendingChange(hasChange);
        const [next, previous] = await Promise.all([
          listAppointments(client, 'upcoming'),
          listAppointments(client, 'history'),
        ]);

        if (version !== sequence.current) return;

        setLoaded(true);
        setUpcoming(next);
        setHistory(previous);
      } catch (error) {
        if (version === sequence.current)
          setMessage(error instanceof Error ? error.message : 'Não foi possível carregar.');
      } finally {
        if (version === sequence.current) setLoading(false);
      }
    },
    [client, status],
  );

  useFocusEffect(
    useCallback(() => {
      // Deslogado: empilha o login (push, não `Redirect`) para o voltar nativo retornar à aba.
      // O ref evita reempilhar ao voltar; zera quando a sessão volta a ser válida. Igual no perfil.
      if (status === 'anonymous' && !redirected.current) {
        redirected.current = true;
        router.push('/login');
      }

      if (status === 'authenticated') redirected.current = false;

      void load();

      return () => {
        sequence.current++;
      };
    }, [load, status]),
  );

  async function recover(change = false) {
    if (busy) return;

    setBusy(true);
    setMessage('Recuperando tentativa…');

    try {
      const appointment = change
        ? await recoverAppointmentChange(client)
        : await recoverAppointment(client);

      if (appointment) details(appointment.id);
      else setMessage('Não há tentativa pendente.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível recuperar.');
    } finally {
      setBusy(false);
      void load(false);
    }
  }

  const [next, ...later] = upcoming;
  const authenticated = status === 'authenticated';

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + BOTTOM_NAV_SPACE },
        ]}
        refreshControl={
          authenticated ? (
            <RefreshControl
              refreshing={false}
              onRefresh={() => void load()}
              tintColor={color.action.primary}
              colors={[color.action.primary]}
            />
          ) : undefined
        }
      >
        <Text accessibilityRole="header" style={[typography.displaySm, styles.primary]}>
          Minhas reservas
        </Text>

        {status === 'anonymous' && (
          <View style={styles.notice}>
            <Text style={[typography.bodyMd, styles.secondary]}>
              Entre na sua conta para ver e gerenciar suas reservas.
            </Text>
            <Button title="Entrar" onPress={() => router.push('/login')} />
          </View>
        )}

        {status === 'error' && (
          <StateView icon={WifiOff} title="Não foi possível carregar" message={sessionMessage}>
            <Button
              title="Verificar sessão novamente"
              variant="outline"
              size="md"
              onPress={() => void client.restore()}
            />
          </StateView>
        )}

        {authenticated && (pending || pendingChange) && (
          <View style={styles.notice}>
            <Text style={[typography.bodySm, styles.secondary]}>
              Uma tentativa ficou sem resposta. Recupere antes de fazer outra reserva ou alteração.
            </Text>
            {pending && (
              <Button
                title={busy ? 'Recuperando…' : 'Recuperar confirmação pendente'}
                variant="outline"
                size="md"
                disabled={busy}
                onPress={() => void recover()}
              />
            )}
            {pendingChange && (
              <Button
                title="Recuperar cancelamento ou reagendamento"
                variant="outline"
                size="md"
                disabled={busy}
                onPress={() => void recover(true)}
              />
            )}
          </View>
        )}

        {authenticated && <Segmented options={scopes} value={scope} onChange={setScope} />}

        {(status === 'loading' || (authenticated && loading && !loaded)) && (
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Carregando reservas"
            style={styles.loadingList}
          >
            <NextAppointmentCardSkeleton />
            <AppointmentCardSkeleton />
            <AppointmentCardSkeleton />
          </View>
        )}

        {authenticated && !loaded && !loading && (
          <Button
            title="Tentar novamente"
            variant="outline"
            size="md"
            onPress={() => void load()}
          />
        )}

        {loaded && scope === 'upcoming' && (
          <>
            {!next && (
              <View style={styles.empty}>
                <View style={styles.emptyIcon}>
                  <CalendarPlus size={28} color={color.text.brand} />
                </View>
                <View style={styles.emptyText}>
                  <Text style={[typography.h3, styles.primary]}>Nenhuma reserva por aqui</Text>
                  <Text style={[typography.bodyMd, styles.emptyBody]}>
                    Que tal marcar seu próximo corte? Escolha o serviço, o profissional e o horário
                    em segundos.
                  </Text>
                </View>
                <Button
                  title="Agendar um serviço"
                  onPress={() => router.navigate('/')}
                  style={styles.emptyButton}
                />
              </View>
            )}
            {next && (
              <NextAppointmentCard
                appointment={next}
                onDetails={() => details(next.id)}
                onReschedule={() => details(next.id, 'reschedule')}
              />
            )}
            {later.map((appointment) => (
              <AppointmentCard
                key={appointment.id}
                appointment={appointment}
                variant="upcoming"
                onDetails={() => details(appointment.id)}
                onCancel={() => details(appointment.id, 'cancel')}
              />
            ))}
            {next && (
              <Text style={[typography.bodyXs, styles.muted]}>
                Cancelamentos e reagendamentos são liberados até 2 horas antes do horário.
              </Text>
            )}
          </>
        )}

        {loaded && scope === 'history' && (
          <>
            {!history.length && (
              <Text style={[typography.bodyMd, styles.secondary]}>Seu histórico está vazio.</Text>
            )}
            {history.map((appointment) => (
              <AppointmentCard
                key={appointment.id}
                appointment={appointment}
                variant="history"
                onBookAgain={() =>
                  router.push({
                    pathname: '/services/[id]',
                    params: {
                      id: appointment.service.id,
                      professionalId: appointment.professional.id,
                    },
                  })
                }
              />
            ))}
          </>
        )}

        <Message text={message} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.default },
  content: { flexGrow: 1, gap: spacing.lg + spacing.xs, paddingHorizontal: layout.screenMargin },
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  muted: { color: color.text.muted },
  notice: { gap: spacing.md },
  loadingList: { gap: spacing.lg + spacing.xs },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xl,
    paddingVertical: spacing['3xl'],
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: color.bg.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: { alignItems: 'center', gap: spacing.xs },
  emptyBody: { color: color.text.secondary, textAlign: 'center' },
  emptyButton: { alignSelf: 'stretch' },
});
