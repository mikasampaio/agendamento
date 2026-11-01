import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import {
  type Appointment,
  hasPendingAppointment,
  hasPendingAppointmentChange,
  listAppointments,
  recoverAppointment,
  recoverAppointmentChange,
} from '../../src/appointments';
import { money } from '../../src/catalog';
import { useSession } from '../../src/session';
import { Button, Message, Screen } from '../../src/ui';

export default function Appointments() {
  const { client, status, message: sessionMessage } = useSession();
  const [upcoming, setUpcoming] = useState<Appointment[]>([]);
  const [history, setHistory] = useState<Appointment[]>([]);
  const sequence = useRef(0);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pendingChange, setPendingChange] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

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
      void load();

      return () => {
        sequence.current++;
      };
    }, [load]),
  );

  async function recover(change = false) {
    if (busy) return;

    setBusy(true);
    setMessage('Recuperando tentativa…');

    try {
      const appointment = change
        ? await recoverAppointmentChange(client)
        : await recoverAppointment(client);

      if (appointment)
        router.push({ pathname: '/appointments/[id]', params: { id: appointment.id } });
      else setMessage('Não há tentativa pendente.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível recuperar.');
    } finally {
      setBusy(false);
      void load(false);
    }
  }

  const section = (title: string, values: Appointment[], empty: string) => (
    <View style={{ gap: 10 }}>
      <Text accessibilityRole="header">{title}</Text>
      {!values.length && <Message text={empty} />}
      {values.map((appointment) => (
        <View key={appointment.id} style={{ gap: 6, paddingVertical: 10 }}>
          <Text>{appointment.service.name}</Text>
          <Text>
            {appointment.localDate} às {appointment.localTime} · {appointment.professional.name}
          </Text>
          <Text>
            {money(appointment.service.priceCents)} · {appointment.status}
          </Text>
          <Link href={{ pathname: '/appointments/[id]', params: { id: appointment.id } }}>
            Ver detalhes
          </Link>
        </View>
      ))}
    </View>
  );

  return (
    <Screen title="Meus agendamentos">
      <Link href="/">Voltar ao início</Link>
      {status !== 'authenticated' && <Link href="/login">Entre para consultar</Link>}
      {loading && <ActivityIndicator accessibilityLabel="Carregando agendamentos" />}
      {pendingChange && status === 'authenticated' && (
        <Button
          title="Recuperar cancelamento ou reagendamento pendente"
          disabled={busy}
          onPress={() => void recover(true)}
        />
      )}
      {pending && status === 'authenticated' && (
        <Button
          title={busy ? 'Recuperando…' : 'Recuperar confirmação pendente'}
          disabled={busy}
          onPress={() => void recover()}
        />
      )}
      {status === 'error' && (
        <>
          <Message text={sessionMessage} />
          <Button title="Verificar sessão novamente" onPress={() => void client.restore()} />
        </>
      )}
      {status === 'authenticated' && !loading && (
        <>
          <Button title="Atualizar agendamentos" disabled={busy} onPress={() => void load()} />
          {loaded && section('Próximos', upcoming, 'Nenhum próximo agendamento.')}
          {loaded && section('Histórico', history, 'Seu histórico está vazio.')}
        </>
      )}
      <Message text={message} />
    </Screen>
  );
}
