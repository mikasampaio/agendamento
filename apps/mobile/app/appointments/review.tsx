import { Link, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';
import {
  type AppointmentRequest,
  createAppointment,
  recoverAppointment,
} from '../../src/appointments';
import { money, publicRequest, type Selection } from '../../src/catalog';
import { useSession } from '../../src/session';
import { ApiError } from '../../src/session-client';
import { Button, Message, Screen } from '../../src/ui';

export default function AppointmentReview() {
  const params = useLocalSearchParams<{
    serviceId: string;
    professionalId: string;
    startAt: string;
    localDate: string;
    localTime: string;
  }>();
  const { client, status } = useSession();
  const [selection, setSelection] = useState<Selection | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [uncertain, setUncertain] = useState(false);

  useEffect(() => {
    let active = true;

    publicRequest<Selection>(`services/${params.serviceId}/professionals/${params.professionalId}`)
      .then((result) => {
        if (active) setSelection(result);
      })
      .catch((error) => {
        if (active)
          setMessage(error instanceof Error ? error.message : 'Não foi possível revisar.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [params.professionalId, params.serviceId]);

  function request(): AppointmentRequest | null {
    if (!selection) return null;

    return {
      serviceId: selection.service.id,
      professionalId: selection.professional.id,
      startAt: params.startAt,
      expectedServiceName: selection.service.name,
      expectedPriceCents: selection.service.priceCents,
      expectedDurationMinutes: selection.service.durationMinutes,
    };
  }

  async function confirm() {
    const body = request();

    if (!body || busy) return;

    setBusy(true);
    setMessage('');
    setUncertain(false);

    try {
      const appointment = await createAppointment(client, body);

      router.replace({
        pathname: '/appointments/[id]',
        params: { id: appointment.id, created: 'true' },
      });
    } catch (error) {
      const details = error instanceof ApiError ? (error.details as { code?: string }) : undefined;

      if (error instanceof ApiError && error.status === 0) {
        setUncertain(true);
        setMessage(
          'A conexão caiu antes de sabermos o resultado. Recupere esta tentativa; não inicie outra.',
        );
      } else if (details?.code === 'SLOT_UNAVAILABLE') {
        setMessage(
          'O horário foi ocupado durante sua escolha. Atualize e selecione outro horário.',
        );
      } else {
        setMessage(error instanceof Error ? error.message : 'Não foi possível confirmar.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function recover() {
    if (busy) return;

    setBusy(true);
    setMessage('Recuperando tentativa…');

    try {
      const appointment = await recoverAppointment(client);

      if (!appointment) {
        setMessage('Não há tentativa pendente.');
        setUncertain(false);

        return;
      }

      router.replace({
        pathname: '/appointments/[id]',
        params: { id: appointment.id, created: 'true' },
      });
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : 'Não foi possível recuperar a tentativa.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen title="Revisar agendamento">
      <Link href={{ pathname: '/services/[id]', params: { id: params.serviceId } }}>
        Voltar aos horários
      </Link>
      {loading && <ActivityIndicator accessibilityLabel="Carregando revisão" />}
      {selection && (
        <>
          <Text accessibilityRole="header">{selection.service.name}</Text>
          <Text>Profissional: {selection.professional.name}</Text>
          <Text>Data: {params.localDate}</Text>
          <Text>Horário: {params.localTime}</Text>
          <Text>Duração: {selection.service.durationMinutes} minutos</Text>
          <Text>Valor presencial: {money(selection.service.priceCents)}</Text>
          <Message text="O horário será revalidado durante a confirmação. Selecioná-lo não criou uma reserva." />
          {status === 'authenticated' ? (
            <Button
              title={busy ? 'Confirmando…' : 'Confirmar agendamento'}
              disabled={busy}
              onPress={() => void confirm()}
            />
          ) : (
            <Link href="/login">Entre como cliente para confirmar</Link>
          )}
        </>
      )}
      {uncertain && (
        <Button
          title={busy ? 'Recuperando…' : 'Recuperar tentativa sem duplicar'}
          disabled={busy}
          onPress={() => void recover()}
        />
      )}
      <Message text={message} />
    </Screen>
  );
}
