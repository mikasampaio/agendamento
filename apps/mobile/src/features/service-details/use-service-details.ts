import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useBooking, useCatalogQuery } from '../../hooks';
import { civilDays } from '../../lib/dates';
import { priceOn } from '../../lib/promotions';
import { getProfessionalSchedule, getServiceDetails, getSlots } from '../../services/catalog';
import { useSession } from '../../session';
import type { Unit } from '../../units';

/**
 * Estado e ações da tela de serviço: carrega serviço/profissionais/política, calcula horários e
 * encapsula a confirmação idempotente. Escolher profissional ou data zera o horário selecionado.
 */
export function useServiceDetails(unit: Unit) {
  const { id, professionalId } = useLocalSearchParams<{ id: string; professionalId?: string }>();
  const { status } = useSession();

  const [professionalChoice, setProfessionalChoice] = useState(professionalId ?? null);
  const [dateChoice, setDateChoice] = useState<string | null>(null);
  const [startChoice, setStartChoice] = useState<string | null>(null);
  const [skipToday, setSkipToday] = useState(false);

  const query = useCatalogQuery(`service-${id}?unitId=${unit.id}`, (signal) =>
    getServiceDetails(unit.id, id, signal),
  );

  const professionals = query.data?.professionals ?? [];
  // A escolha só vale enquanto o profissional continuar atendendo; sem escolha, o primeiro já vem
  // selecionado para a data e os horários aparecerem direto (o cliente troca pelos chips).
  const professional =
    professionals.find((item) => item.id === professionalChoice) ?? professionals[0];

  // Expediente do profissional: dias sem intervalos ficam desabilitados no seletor de data.
  const schedule = useQuery({
    queryKey: ['schedule', professional?.id],
    enabled: !!professional,
    queryFn: ({ signal }) => getProfessionalSchedule(professional?.id ?? '', signal),
  });

  const openWeekdays = new Set(
    (schedule.data?.weekly ?? [])
      .filter((week) => week.intervals.length)
      .map((week) => week.weekday),
  );
  const weekdayOf = (civilDate: string) => new Date(`${civilDate}T00:00:00Z`).getUTCDay();

  const today = query.data?.policy.today;

  // Hoje fica indisponível quando o profissional não atende no dia ou quando já não há horários
  // (a janela mínima de 60 min passou): a API devolve lista vazia e marcamos `skipToday`.
  const days = (
    query.data ? civilDays(query.data.policy.today, query.data.policy.maximumDate) : []
  ).map((day) => ({
    ...day,
    disabled:
      (!!schedule.data && !openWeekdays.has(weekdayOf(day.date))) ||
      (skipToday && day.date === today),
  }));

  // Padrão: primeiro dia atendido (pula hoje fechado ou sem horários); a escolha do cliente
  // prevalece, salvo quando cai num dia que o profissional selecionado não atende.
  const firstOpenDate = days.find((day) => !day.disabled)?.date;
  const chosenOpen = dateChoice && !days.find((day) => day.date === dateChoice)?.disabled;
  const date = (chosenOpen ? dateChoice : firstOpenDate) ?? today;

  const slots = useQuery({
    queryKey: ['slots', id, professional?.id, date],
    // Espera o expediente para não buscar horários de um dia fechado antes de pular para o primeiro aberto.
    enabled: !!professional && !!date && !schedule.isPending,
    staleTime: 0,
    queryFn: ({ signal }) =>
      getSlots({ serviceId: id, professionalId: professional?.id ?? '', date: date ?? '' }, signal),
  });

  // Hoje atende no expediente mas voltou sem horários: desabilita o dia e deixa o padrão pular
  // para o próximo aberto. Só vale para hoje; dias futuros vazios mantêm a mensagem.
  useEffect(() => {
    if (date === today && slots.data && !slots.data.slots.length) setSkipToday(true);
  }, [date, today, slots.data]);

  // Pré-seleciona o primeiro horário livre; a escolha explícita do cliente prevalece.
  const startAt = startChoice ?? slots.data?.slots[0]?.startAt ?? null;
  const slot = slots.data?.slots.find((item) => item.startAt === startAt);
  const pricing = slots.data?.pricing;

  const booking = useBooking({
    onSlotTaken: () => {
      setStartChoice(null);
      void slots.refetch();
    },
  });

  const service = query.data?.service;
  const priceCents = pricing?.priceCents ?? (service && date ? priceOn(service, date) : 0);
  const listPriceCents = pricing?.listPriceCents ?? service?.priceCents ?? 0;

  const onChooseProfessional = (choice: string) => {
    setProfessionalChoice(choice);
    setStartChoice(null);
    setSkipToday(false);
  };

  const onChooseDate = (choice: string) => {
    setDateChoice(choice);
    setStartChoice(null);
  };

  const onChooseTime = (choice: string) => setStartChoice(choice);

  const onConfirm = () => {
    if (!query.data || !professional || !slot || !slots.data || !pricing) return;

    void booking.confirm({
      serviceId: query.data.service.id,
      professionalId: professional.id,
      startAt: slot.startAt,
      expectedServiceName: query.data.service.name,
      expectedPriceCents: pricing.priceCents,
      expectedDurationMinutes: slots.data.durationMinutes,
    });
  };

  return {
    status,
    query,
    slots,
    service,
    professionals,
    professional,
    days,
    date,
    startAt,
    slot,
    pricing,
    priceCents,
    listPriceCents,
    durationMinutes: slots.data?.durationMinutes,
    booking,
    onChooseProfessional,
    onChooseDate,
    onChooseTime,
    onConfirm,
    onRecover: () => void booking.recover(),
    onRetry: () => void query.refetch(),
    onRetrySlots: () => void slots.refetch(),
  };
}
