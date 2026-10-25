import { Link, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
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
  const { client, status } = useSession();
  const [upcoming, setUpcoming] = useState<Appointment[]>([]);
  const [history, setHistory] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pendingChange, setPendingChange] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    if (status !== 'authenticated') {
      setLoading(false);

      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const [next, previous, hasPending, hasChange] = await Promise.all([
        listAppointments(client, 'upcoming'),
        listAppointments(client, 'history'),
        hasPendingAppointment(),
        hasPendingAppointmentChange(),
      ]);

      setUpcoming(next);
      setHistory(previous);
      setPending(hasPending);
      setPendingChange(hasChange);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível carregar.');
    } finally {
      setLoading(false);
    }
  }, [client, status]);

  useFocusEffect(
    useCallback(() => {
      void load();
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
      void load();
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
      {pending && (
        <Button
          title={busy ? 'Recuperando…' : 'Recuperar confirmação pendente'}
          disabled={busy}
          onPress={() => void recover()}
        />
      )}
      {status === 'authenticated' && !loading && (
        <>
          <Button title="Atualizar agendamentos" disabled={busy} onPress={() => void load()} />
          {section('Próximos', upcoming, 'Nenhum próximo agendamento.')}
          {section('Histórico', history, 'Seu histórico está vazio.')}
        </>
      )}
      <Message text={message} />
    </Screen>
  );
}
