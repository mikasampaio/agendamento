import { router } from 'expo-router';
import { View } from 'react-native';
import { ProfessionalCard, ServiceCard } from '../../components/cards';
import { Message, Section } from '../../components/ui';
import { fromPrice, priceOn } from '../../lib/promotions';
import type { ProfessionalSummary, Service } from '../../services/catalog';
import { spacing } from '../../theme';

/** Resultado da busca geral em cards grandes (adapta o Card Profissional 59:127 aos serviços). */
export function SearchResults({
  services,
  professionals,
  allServices,
  today,
}: {
  services: Service[];
  professionals: ProfessionalSummary[];
  allServices: Service[];
  today: string;
}) {
  if (!services.length && !professionals.length)
    return <Message text="Nenhum resultado para a busca." />;

  return (
    <View style={{ gap: spacing.lg + spacing.xs }}>
      {!!services.length && (
        <Section title="Serviços">
          <View style={{ gap: spacing.md }}>
            {services.map((service) => (
              <ServiceCard
                key={service.id}
                name={service.name}
                description={service.description}
                durationMinutes={service.durationMinutes}
                listPriceCents={service.priceCents}
                priceCents={priceOn(service, today)}
                onPress={() =>
                  router.push({ pathname: '/services/[id]', params: { id: service.id } })
                }
              />
            ))}
          </View>
        </Section>
      )}

      {!!professionals.length && (
        <Section title="Profissionais">
          <View style={{ gap: spacing.md }}>
            {professionals.map((professional) => {
              const open = () =>
                router.push({
                  pathname: '/professionals/[id]',
                  params: { id: professional.id },
                });

              return (
                <ProfessionalCard
                  key={professional.id}
                  name={professional.name}
                  bio={professional.bio}
                  fromPriceCents={fromPrice(professional.serviceIds, allServices, today)}
                  onPress={open}
                  onBook={open}
                />
              );
            })}
          </View>
        </Section>
      )}
    </View>
  );
}
