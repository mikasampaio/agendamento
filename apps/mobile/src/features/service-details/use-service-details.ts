import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useBooking, useCatalogQuery } from '../../hooks';
import { civilDays } from '../../lib/dates';
import { priceOn } from '../../lib/promotions';
import { getServiceDetails, getSlots } from '../../services/catalog';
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
  const [startAt, setStartAt] = useState<string | null>(null);

  const query = useCatalogQuery(`service-${id}?unitId=${unit.id}`, (signal) =>
    getServiceDetails(unit.id, id, signal),
  );

  const professionals = query.data?.professionals ?? [];
  // A escolha só vale enquanto o profissional continuar atendendo; sem escolha, o primeiro já vem
  // selecionado para a data e os horários aparecerem direto (o cliente troca pelos chips).
  const professional =
    professionals.find((item) => item.id === professionalChoice) ?? professionals[0];
  const date = dateChoice ?? query.data?.policy.today;

  const slots = useQuery({
    queryKey: ['slots', id, professional?.id, date],
    enabled: !!professional && !!date,
    staleTime: 0,
    queryFn: ({ signal }) =>
      getSlots({ serviceId: id, professionalId: professional?.id ?? '', date: date ?? '' }, signal),
  });

  const slot = slots.data?.slots.find((item) => item.startAt === startAt);
  const pricing = slots.data?.pricing;

  const booking = useBooking({
    onSlotTaken: () => {
      setStartAt(null);
      void slots.refetch();
    },
  });

  const service = query.data?.service;
  const days = query.data ? civilDays(query.data.policy.today, query.data.policy.maximumDate) : [];
  const priceCents = pricing?.priceCents ?? (service && date ? priceOn(service, date) : 0);
  const listPriceCents = pricing?.listPriceCents ?? service?.priceCents ?? 0;

  const onChooseProfessional = (choice: string) => {
    setProfessionalChoice(choice);
    setStartAt(null);
  };

  const onChooseDate = (choice: string) => {
    setDateChoice(choice);
    setStartAt(null);
  };

  const onChooseTime = (choice: string) => setStartAt(choice);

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
