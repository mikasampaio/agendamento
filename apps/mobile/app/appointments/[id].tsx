import { Link, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text } from 'react-native';
import { Price } from '../../src/components/price';
import { Button, Field, Message, Screen } from '../../src/components/ui';
import {
  type Appointment,
  appointmentDetail,
  changeAppointment,
  recoverAppointmentChange,
} from '../../src/services/appointments';
import { type Availability, money } from '../../src/services/catalog';
import { ApiError } from '../../src/services/session-client';
import { useSession } from '../../src/session';

export default function AppointmentDetails() {
  const { id, created, action } = useLocalSearchParams<{
    id: string;
    created?: string;
    action?: 'cancel' | 'reschedule';
  }>();
  const { client, status, user, message: sessionMessage } = useSession();
  const running = useRef(false);
  const generation = useRef(0);
  const scope = useRef('');
  const currentId = useRef(id);
  currentId.current = id;
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'cancel' | 'reschedule' | null>(null);
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<Availability | null>(null);
  const [selected, setSelected] = useState<Availability['slots'][number] | null>(null);
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(created === 'true' ? 'Agendamento confirmado.' : '');

  useEffect(() => {
    if (status === 'error' || status === 'loading') return;
    const next = `${user?.id ?? ''}:${id}`;
    if (scope.current !== next) {
      scope.current = next;
      setMode(action === 'cancel' || action === 'reschedule' ? action : null);
      setReason('');
      setDate('');
      setSlots(null);
      setSelected(null);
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

  async function confirm() {
    if (!appointment || !mode || (mode === 'reschedule' && !selected)) return;

    const result = await changeAppointment(client, {
      id,
      action: mode,
      body: {
        ...(reason.trim() ? { reason: reason.trim() } : {}),
        ...(mode === 'reschedule' ? { startAt: selected?.startAt } : {}),
      },
    });

    if (currentId.current !== result.id) return;
    setAppointment(result);
    const refreshed = await load();
    setMode(null);
    setSelected(null);
    setSlots(null);
    setMessage(
      `${mode === 'cancel' ? 'Agendamento cancelado. O horário foi liberado.' : 'Reagendamento confirmado.'}${refreshed ? '' : ' Tente atualizar os detalhes novamente.'}`,
    );
  }

  return (
    <Screen title={created === 'true' ? 'Agendamento confirmado' : 'Detalhes do agendamento'}>
      <Link href="/appointments">Voltar aos agendamentos</Link>
      {status !== 'authenticated' && <Link href="/login">Entre para consultar</Link>}
      {loading && <ActivityIndicator accessibilityLabel="Carregando agendamento" />}
      {status === 'error' && (
        <>
          <Message text={sessionMessage} />
          <Button title="Verificar sessão novamente" onPress={() => void client.restore()} />
        </>
      )}
      {status === 'authenticated' && !appointment && !loading && (
        <Button title="Tentar carregar detalhes novamente" onPress={() => void load()} />
      )}
      {appointment && status === 'authenticated' && (
        <>
          <Text accessibilityRole="header">{appointment.service.name}</Text>
          <Text>Status: {appointment.status}</Text>
          <Text>Profissional: {appointment.professional.name}</Text>
          <Text>
            Unidade: {appointment.unit.name} · {appointment.unit.address}
          </Text>
          <Text>
            Data: {appointment.localDate} às {appointment.localTime}
          </Text>
          <Text>Fuso: {appointment.timezone}</Text>
          <Text>Duração: {appointment.service.durationMinutes} minutos</Text>
          <Text>
            Valor presencial:{' '}
            <Price
              listPriceCents={appointment.service.listPriceCents}
              priceCents={appointment.service.priceCents}
            />
            {appointment.service.discountCents > 0 ? ' (promoção confirmada)' : ''}
          </Text>
          {appointment.status === 'CONFIRMED' && (
            <>
              <Text>
                Cancelamento e reagendamento até 2 horas antes do início. Após o prazo, entre em
                contato com o estabelecimento.
              </Text>
              <Button
                title="Cancelar agendamento"
                disabled={busy}
                onPress={() => {
                  setMode('cancel');
                  setSelected(null);
                }}
              />
              <Button
                title="Escolher novo horário"
                disabled={busy}
                onPress={() => {
                  setMode('reschedule');
                  setSelected(null);
                  setSlots(null);
                }}
              />
            </>
          )}
          {mode && (
            <>
              <Field
                label="Motivo (opcional)"
                value={reason}
                maxLength={500}
                editable={!busy}
                onChangeText={setReason}
              />
              {mode === 'cancel' ? (
                <Text>Confirma o cancelamento deste agendamento?</Text>
              ) : (
                <>
                  <Field
                    label={`Nova data (AAAA-MM-DD), fuso ${appointment.timezone}`}
                    value={date}
                    editable={!busy}
                    onChangeText={(value) => {
                      setDate(value);
                      setSelected(null);
                      setSlots(null);
                    }}
                  />
                  <Button
                    title="Buscar horários"
                    disabled={busy}
                    onPress={() =>
                      void run(async () => {
                        setSlots(null);
                        setSelected(null);
                        setSlots(
                          await client.request<Availability>(
                            `/appointments/${id}/slots?date=${encodeURIComponent(date)}`,
                          ),
                        );
                      })
                    }
                  />
                  {slots && !slots.slots.length && (
                    <Text>Nenhum horário disponível nesta data.</Text>
                  )}
                  {slots?.slots.map((slot) => (
                    <Button
                      key={slot.startAt}
                      title={slot.localTime}
                      selected={selected?.startAt === slot.startAt}
                      disabled={busy}
                      onPress={() => setSelected(slot)}
                    />
                  ))}
                  {selected && (
                    <Text>
                      Revise: de {appointment.localDate} às {appointment.localTime} para{' '}
                      {slots?.date} às {selected.localTime} ({appointment.timezone}). Duração e
                      valor preservados: {appointment.service.durationMinutes} min,{' '}
                      {money(appointment.service.priceCents)}.
                    </Text>
                  )}
                </>
              )}
              <Button
                title={mode === 'cancel' ? 'Confirmar cancelamento' : 'Confirmar reagendamento'}
                disabled={busy || (mode === 'reschedule' && !selected)}
                onPress={() => void run(confirm)}
              />
              <Button title="Voltar sem alterar" disabled={busy} onPress={() => setMode(null)} />
            </>
          )}
          <Button
            title="Recuperar alteração incerta"
            disabled={busy}
            onPress={() =>
              void run(async () => {
                const result = await recoverAppointmentChange(client);
                if (result) {
                  if (result.id !== id)
                    router.replace({ pathname: '/appointments/[id]', params: { id: result.id } });
                  await load();
                  setMode(null);
                  setMessage('Alteração recuperada. Consulte os detalhes atualizados.');
                } else setMessage('Nenhuma alteração pendente.');
              })
            }
          />
          {busy && <ActivityIndicator accessibilityLabel="Processando alteração" />}
          <Button
            title="Atualizar detalhes"
            disabled={busy || loading}
            onPress={() => void load()}
          />
        </>
      )}
      <Message text={message} />
    </Screen>
  );
}
