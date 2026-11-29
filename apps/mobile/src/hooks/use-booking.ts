import { router } from 'expo-router';
import { useState } from 'react';
import {
  type AppointmentRequest,
  createAppointment,
  recoverAppointment,
} from '../services/appointments';
import { ApiError } from '../services/session-client';
import { useSession } from '../session';

/**
 * Confirmação da reserva com a mesma chave de idempotência em caso de dúvida. Sem resposta (rede ou
 * 5xx), a tentativa fica incerta: só pode ser recuperada, nunca reenviada como nova.
 */
export function useBooking({ onSlotTaken }: { onSlotTaken: () => void }) {
  const { client } = useSession();
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [message, setMessage] = useState('');

  const done = (id: string) =>
    router.replace({ pathname: '/appointments/confirmed', params: { id } });

  async function confirm(request: AppointmentRequest) {
    if (busy) return;

    setBusy(true);
    setMessage('');
    setUncertain(false);

    try {
      done((await createAppointment(client, request)).id);
    } catch (error) {
      const details = error instanceof ApiError ? (error.details as { code?: string }) : undefined;

      if (!(error instanceof ApiError) || error.status === 0 || error.status >= 500) {
        setUncertain(true);
        setMessage(
          'A conexão caiu antes de sabermos o resultado. Recupere esta tentativa; não inicie outra.',
        );
      } else if (details?.code === 'SLOT_UNAVAILABLE') {
        setMessage('Esse horário acabou de ser ocupado. Escolha outro.');
        onSlotTaken();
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
        setUncertain(false);
        setMessage('Não há tentativa pendente.');

        return;
      }

      done(appointment.id);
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

  return { busy, uncertain, message, confirm, recover };
}
