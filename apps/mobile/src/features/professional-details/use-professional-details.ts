import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useCatalogQuery } from '../../hooks';
import { priceOn } from '../../lib/promotions';
import { getProfessionalDetails, money, type Service } from '../../services/catalog';
import type { Unit } from '../../units';

export type ProfessionalTab = 'services' | 'bio' | 'schedule';

/** Faixa de preço dos serviços (promoção do dia incluída): "R$ 45,00" ou "R$ 30,00 – R$ 120,00". */
function priceSpan(services: Service[], today: string) {
  const prices = services.map((service) => priceOn(service, today));
  const min = Math.min(...prices);
  const max = Math.max(...prices);

  return min === max ? money(min) : `${money(min)} – ${money(max)}`;
}

/** Faixa de duração dos serviços: "45 min" ou "30 – 75 min". */
function durationSpan(services: Service[]) {
  const durations = services.map((service) => service.durationMinutes);
  const min = Math.min(...durations);
  const max = Math.max(...durations);

  return min === max ? `${min} min` : `${min} – ${max} min`;
}

/** Perfil do profissional: abas serviços/bio, seleção de serviço e navegação para agendar. */
export function useProfessionalDetails(unit: Unit) {
  const { id } = useLocalSearchParams<{ id: string }>();

  const [tab, setTab] = useState<ProfessionalTab>('services');
  const [choice, setChoice] = useState<string | null>(null);

  const query = useCatalogQuery(`professional-${id}?unitId=${unit.id}`, (signal) =>
    getProfessionalDetails(unit.id, id, signal),
  );

  const professional = query.data?.professional;
  const today = query.data?.policy.today;
  const services = professional?.services ?? [];

  // Nada vem pré-selecionado; mantém a escolha só enquanto o serviço continuar reservável.
  const selectedId = services.find((service) => service.id === choice)?.id;

  const priceRange = today && services.length ? priceSpan(services, today) : undefined;
  const durationRange = services.length ? durationSpan(services) : undefined;

  const onBook = () => {
    if (!professional || !selectedId) return;

    router.push({
      pathname: '/services/[id]',
      params: { id: selectedId, professionalId: professional.id },
    });
  };

  return {
    query,
    professional,
    today,
    schedule: query.data?.schedule,
    openNow: query.data?.schedule.openNow,
    tab,
    selectedId,
    priceRange,
    durationRange,
    onChangeTab: setTab,
    onSelectService: setChoice,
    onBook,
    onRetry: () => void query.refetch(),
  };
}
