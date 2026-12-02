import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { civilDays } from '../../lib/dates';
import { type Appointment, rescheduleSlots } from '../../services/appointments';
import { getPolicy } from '../../services/catalog';
import { useSession } from '../../session';

/**
 * Datas e horários para reagendar: política e horários vêm da API (fuso da unidade). Trocar a data
 * zera o horário; o primeiro horário livre fica pré-selecionado, mas a escolha do cliente prevalece.
 *
 * Um dia que a API devolve sem horários (hoje já tarde, dia fechado) é desabilitado e a seleção
 * avança sozinha para o próximo dia disponível — sem buscar o expediente do profissional à parte.
 */
export function useReschedule(appointment: Appointment, enabled: boolean) {
  const { client } = useSession();

  const [dateChoice, setDateChoice] = useState<string | null>(null);
  const [startChoice, setStartChoice] = useState<string | null>(null);
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());

  const policy = useQuery({
    queryKey: ['policy', appointment.unit.id],
    enabled,
    queryFn: ({ signal }) => getPolicy(appointment.unit.id, signal),
  });

  const days = (policy.data ? civilDays(policy.data.today, policy.data.maximumDate) : []).map(
    (day) => ({ ...day, disabled: closed.has(day.date) }),
  );

  const chosenOpen = dateChoice && !closed.has(dateChoice);
  const date = (chosenOpen ? dateChoice : days.find((day) => !day.disabled)?.date) ?? null;

  const slots = useQuery({
    queryKey: ['reschedule-slots', appointment.id, date],
    enabled: enabled && !!date,
    staleTime: 0,
    queryFn: () => rescheduleSlots(client, appointment.id, date ?? ''),
  });

  // Dia sem horários vira desabilitado; `data.date === date` evita agir sobre resposta do dia anterior.
  useEffect(() => {
    const data = slots.data;

    if (data && data.date === date && !data.slots.length && !closed.has(data.date)) {
      setClosed((prev) => new Set(prev).add(data.date));
      setStartChoice(null);
    }
  }, [slots.data, date, closed]);

  const startAt = startChoice ?? slots.data?.slots[0]?.startAt ?? null;
  const slot = slots.data?.slots.find((item) => item.startAt === startAt) ?? null;

  return {
    policy,
    slots,
    days,
    date,
    startAt,
    slot,
    onChooseDate: (choice: string) => {
      setDateChoice(choice);
      setStartChoice(null);
    },
    onChooseTime: (choice: string) => setStartChoice(choice),
    onRetrySlots: () => void slots.refetch(),
  };
}
