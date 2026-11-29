import { ProfessionalCard } from '../../components/cards';
import { Grid, Message } from '../../components/ui';
import { fromPrice } from '../../lib/promotions';
import type { ProfessionalSummary, Service } from '../../services/catalog';
import { spacing } from '../../theme';

/** Grade de profissionais da lista; cada card abre o perfil e mostra o preço inicial. */
export function ProfessionalsGrid({
  professionals,
  services,
  today,
  search,
  onOpen,
}: {
  professionals: ProfessionalSummary[];
  services: Service[];
  today: string;
  search: string;
  onOpen: (id: string) => void;
}) {
  if (!professionals.length)
    return (
      <Message
        text={
          search ? 'Nenhum profissional encontrado.' : 'Nenhum profissional disponível no momento.'
        }
      />
    );

  return (
    <Grid
      items={professionals}
      keyOf={(professional) => professional.id}
      gap={spacing.sm}
      render={(professional) => (
        <ProfessionalCard
          name={professional.name}
          bio={professional.bio}
          fromPriceCents={fromPrice(professional.serviceIds, services, today)}
          onPress={() => onOpen(professional.id)}
          onBook={() => onOpen(professional.id)}
        />
      )}
    />
  );
}
