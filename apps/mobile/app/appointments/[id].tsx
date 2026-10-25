import { Link, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';
import { type Appointment, appointmentDetail } from '../../src/appointments';
import { money } from '../../src/catalog';
import { useSession } from '../../src/session';
import { Button, Message, Screen } from '../../src/ui';

export default function AppointmentDetails() {
  const { id, created } = useLocalSearchParams<{ id: string; created?: string }>();
  const { client, status } = useSession();
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(created === 'true' ? 'Agendamento confirmado.' : '');

  const load = useCallback(async () => {
    if (status !== 'authenticated') {
      setLoading(false);

      return;
    }

    setLoading(true);

    try {
      setAppointment(await appointmentDetail(client, id));
    } catch (error) {
      setAppointment(null);
      setMessage(error instanceof Error ? error.message : 'Não foi possível carregar.');
    } finally {
      setLoading(false);
    }
  }, [client, id, status]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen title={created === 'true' ? 'Agendamento confirmado' : 'Detalhes do agendamento'}>
      <Link href="/appointments">Voltar aos agendamentos</Link>
      {status !== 'authenticated' && <Link href="/login">Entre para consultar</Link>}
      {loading && <ActivityIndicator accessibilityLabel="Carregando agendamento" />}
      {appointment && (
        <>
          <Text accessibilityRole="header">{appointment.service.name}</Text>
          <Text>Status: {appointment.status}</Text>
          <Text>Profissional: {appointment.professional.name}</Text>
          <Text>
            Data: {appointment.localDate} às {appointment.localTime}
          </Text>
          <Text>Fuso: {appointment.timezone}</Text>
          <Text>Duração: {appointment.service.durationMinutes} minutos</Text>
          <Text>Valor presencial: {money(appointment.service.priceCents)}</Text>
          <Button title="Atualizar detalhes" onPress={() => void load()} />
        </>
      )}
      <Message text={message} />
    </Screen>
  );
}
