import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ServiceRowSkeleton } from '../../src/components/cards';
import { RetryNotice } from '../../src/components/retry-notice';
import { goBack, IconButton, SaveButton, Skeleton, Tabs } from '../../src/components/ui';
import {
  ProfessionalBookingBar,
  ProfessionalGallery,
  ProfessionalOverview,
  ProfessionalSchedule,
  ProfessionalServices,
  type ProfessionalTab,
  useProfessionalDetails,
} from '../../src/features/professional-details';
import { color, layout, radius, spacing, typography } from '../../src/theme';
import { type Unit, UnitGate } from '../../src/units';

/** Medidas fixas do Figma (61:598): foto-hero, quanto o painel sobe, altura do botão e gap do painel. */
const HERO_HEIGHT = 300;
const PANEL_OVERLAP = 28;
const BUTTON_LG_HEIGHT = 56;
const PANEL_GAP = 18;

const PROFESSIONAL_TABS: { value: ProfessionalTab; label: string }[] = [
  { value: 'services', label: 'Serviços' },
  { value: 'bio', label: 'Sobre' },
  { value: 'schedule', label: 'Horários' },
];

export default function ProfessionalDetails() {
  return <UnitGate>{(unit) => <ProfessionalContent unit={unit} />}</UnitGate>;
}

function ProfessionalContent({ unit }: { unit: Unit }) {
  const insets = useSafeAreaInsets();
  const details = useProfessionalDetails(unit);
  const barHeight = BUTTON_LG_HEIGHT + spacing.lg * 2 + insets.bottom;

  const professional = details.professional;
  // O CTA só aparece com um serviço escolhido; sem ele, não reserva o espaço da barra.
  const hasCta = !!professional && !!details.selectedId;

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: (hasCta ? barHeight : insets.bottom) + spacing.xl }}
      >
        <View style={styles.hero} />
        <View style={styles.panel}>
          {details.query.isPending && (
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel="Carregando profissional"
              style={styles.loading}
            >
              <Skeleton height={110} round={radius.lg} />
              <Skeleton height={26} width="65%" />
              <Skeleton height={14} width="80%" />
              <Skeleton height={44} round={radius.full} />
              <ServiceRowSkeleton />
              <ServiceRowSkeleton />
            </View>
          )}

          {details.query.isError && (
            <RetryNotice
              message={details.query.error.message}
              disabled={details.query.isFetching}
              onRetry={details.onRetry}
            />
          )}

          {professional && details.today && (
            <>
              <ProfessionalGallery />

              <ProfessionalOverview
                name={professional.name}
                address={unit.address}
                priceRange={details.priceRange}
                durationRange={details.durationRange}
                openNow={details.openNow}
              />

              <Tabs<ProfessionalTab>
                tabs={PROFESSIONAL_TABS}
                value={details.tab}
                onChange={details.onChangeTab}
              />

              {details.tab === 'services' && (
                <ProfessionalServices
                  services={professional.services}
                  today={details.today}
                  selectedId={details.selectedId}
                  onSelect={details.onSelectService}
                />
              )}

              {details.tab === 'bio' && (
                <Text style={[typography.bodyMd, styles.secondary]}>
                  {professional.bio || 'Sem apresentação.'}
                </Text>
              )}

              {details.tab === 'schedule' && details.schedule && (
                <ProfessionalSchedule weekly={details.schedule.weekly} />
              )}
            </>
          )}
        </View>
      </ScrollView>

      <View style={[styles.topActions, { top: insets.top + spacing.sm }]}>
        <IconButton label="Voltar" onPress={goBack} />
        {professional && <SaveButton size="lg" />}
      </View>

      {hasCta && professional && (
        <ProfessionalBookingBar name={professional.name} canBook onBook={details.onBook} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.default },
  loading: { gap: spacing.lg },
  secondary: { color: color.text.secondary },
  hero: { height: HERO_HEIGHT, backgroundColor: color.bg.muted },
  panel: {
    marginTop: -PANEL_OVERLAP,
    gap: PANEL_GAP,
    paddingTop: spacing.xl,
    paddingHorizontal: layout.screenMargin,
    borderTopLeftRadius: PANEL_OVERLAP,
    borderTopRightRadius: PANEL_OVERLAP,
    backgroundColor: color.bg.default,
  },
  topActions: {
    position: 'absolute',
    left: layout.screenMargin,
    right: layout.screenMargin,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
