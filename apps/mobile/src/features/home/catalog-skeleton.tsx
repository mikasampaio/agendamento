import { View } from 'react-native';
import { ProfessionalCardSkeleton, ServiceTileSkeleton } from '../../components/cards';
import { Grid, Section } from '../../components/ui';
import { spacing } from '../../theme';

const TILES = [0, 1, 2, 3];
const CARDS = [0, 1];

/** Esqueleto do catálogo (serviços em grade + profissionais), imitando a Home e a Busca. */
export function CatalogSkeleton() {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Carregando catálogo"
      style={{ gap: spacing.lg + spacing.xs }}
    >
      <Section title="Serviços">
        <Grid items={TILES} keyOf={(item) => String(item)} render={() => <ServiceTileSkeleton />} />
      </Section>

      <Section title="Profissionais">
        <View style={{ gap: spacing.md }}>
          {CARDS.map((item) => (
            <ProfessionalCardSkeleton key={item} />
          ))}
        </View>
      </Section>
    </View>
  );
}
