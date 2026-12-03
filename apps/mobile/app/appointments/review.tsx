import { Link, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Price } from '../../src/components/price';
import { Button, Message, Screen, Skeleton } from '../../src/components/ui';
import {
  type AppointmentRequest,
  createAppointment,
  recoverAppointment,
} from '../../src/services/appointments';
import { getSlots, type Pricing, publicRequest, type Selection } from '../../src/services/catalog';
import { ApiError } from '../../src/services/session-client';
import { useSession } from '../../src/session';
import { spacing } from '../../src/theme';
import { useUnits } from '../../src/units';

export default function AppointmentReview() {
  const params = useLocalSearchParams<{
    serviceId: string;
    professionalId: string;
    startAt: string;
    localDate: string;
    localTime: string;
  }>();
  const { client, status, message: sessionMessage } = useSession();
  const { unit } = useUnits();
  const [selection, setSelection] = useState<Selection | null>(null);
  const [pricing, setPricing] = useState<Pricing | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const generation = useRef(0);
  const [uncertain, setUncertain] = useState(false);

  const loadSelection = useCallback(async () => {
    const version = ++generation.current;
    setLoading(true);
    setMessage('');
    setSelection(null);
    setPricing(null);

    try {
      // O preço depende da data do atendimento (promoções); a API o calcula junto dos horários.
      const [result, availability] = await Promise.all([
        publicRequest<Selection>(
          `services/${params.serviceId}/professionals/${params.professionalId}`,
        ),
        getSlots({
          serviceId: params.serviceId,
          professionalId: params.professionalId,
          date: params.localDate,
        }),
      ]);

      if (version === generation.current) {
        setSelection(result);
        setPricing(availability.pricing);
      }
    } catch (error) {
      if (version === generation.current)
        setMessage(error instanceof Error ? error.message : 'Não foi possível revisar.');
    } finally {
      if (version === generation.current) setLoading(false);
    }
  }, [params.localDate, params.professionalId, params.serviceId]);

  useEffect(() => {
    void loadSelection();

    return () => {
      generation.current++;
    };
  }, [loadSelection]);

  function request(): AppointmentRequest | null {
    if (!selection || !pricing) return null;

    return {
      serviceId: selection.service.id,
      professionalId: selection.professional.id,
      startAt: params.startAt,
      expectedServiceName: selection.service.name,
      expectedPriceCents: pricing.priceCents,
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

      if (!(error instanceof ApiError) || error.status === 0 || error.status >= 500) {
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
      if (error instanceof ApiError && error.status >= 400 && error.status < 500)
        setUncertain(false);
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
      {status === 'error' && (
        <>
          <Message text={sessionMessage} />
          <Button title="Verificar sessão novamente" onPress={() => void client.restore()} />
        </>
      )}
      {loading && (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Carregando revisão"
          style={{ gap: spacing.md }}
        >
          <Skeleton height={22} width="70%" />
          <Skeleton height={14} width="55%" />
          <Skeleton height={14} width="60%" />
          <Skeleton height={14} width="40%" />
        </View>
      )}
      {!loading && !selection && (
        <Button title="Tentar carregar revisão novamente" onPress={() => void loadSelection()} />
      )}
      {selection && (
        <>
          <Text accessibilityRole="header">{selection.service.name}</Text>
          <Text>Profissional: {selection.professional.name}</Text>
          {unit && (
            <Text>
              Unidade: {unit.name} · {unit.address}
            </Text>
          )}
          <Text>Data: {params.localDate}</Text>
          <Text>Horário: {params.localTime}</Text>
          <Text>Duração: {selection.service.durationMinutes} minutos</Text>
          {pricing && (
            <Text>
              Valor presencial:{' '}
              <Price listPriceCents={pricing.listPriceCents} priceCents={pricing.priceCents} />
              {pricing.discountCents > 0 ? ' (promoção nesta data)' : ''}
            </Text>
          )}
          <Message text="O horário será revalidado durante a confirmação. Selecioná-lo não criou uma reserva." />
          {status === 'authenticated' ? (
            <Button
              title={busy ? 'Confirmando…' : 'Confirmar agendamento'}
              disabled={busy || uncertain}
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
