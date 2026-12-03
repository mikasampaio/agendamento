import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ServiceRowSkeleton } from '../../src/components/cards';
import { RetryNotice } from '../../src/components/retry-notice';
import { goBack, IconButton, Skeleton } from '../../src/components/ui';
import {
  BookingBar,
  ProfessionalPicker,
  SchedulePicker,
  ServiceOverview,
  useServiceDetails,
} from '../../src/features/service-details';
import { color, layout, radius, spacing } from '../../src/theme';
import { type Unit, UnitGate } from '../../src/units';

/** Medidas fixas do Figma (38:463): altura da foto e o quanto o painel sobe sobre ela. */
const HERO_HEIGHT = 305;
const PANEL_OVERLAP = 41;

export default function ServiceDetails() {
  return <UnitGate>{(unit) => <ServiceContent unit={unit} />}</UnitGate>;
}

function ServiceContent({ unit }: { unit: Unit }) {
  const insets = useSafeAreaInsets();
  const details = useServiceDetails(unit);
  const [barHeight, setBarHeight] = useState(0);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={{ paddingBottom: barHeight + spacing.xl }}>
        <View style={styles.hero} />
        <View style={styles.panel}>
          {details.query.isPending && (
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel="Carregando serviço"
              style={styles.loading}
            >
              <Skeleton height={26} width="70%" />
              <Skeleton height={14} width="95%" />
              <Skeleton height={14} width="55%" />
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

          {details.service && (
            <>
              <ServiceOverview
                unit={unit}
                name={details.service.name}
                description={details.service.description}
                listPriceCents={details.listPriceCents}
                priceCents={details.priceCents}
              />

              <ProfessionalPicker
                professionals={details.professionals}
                selectedId={details.professional?.id}
                onChoose={details.onChooseProfessional}
              />

              {details.professional && (
                <SchedulePicker
                  days={details.days}
                  date={details.date}
                  startAt={details.startAt}
                  slots={details.slots}
                  onChooseDate={details.onChooseDate}
                  onChooseTime={details.onChooseTime}
                  onRetry={details.onRetrySlots}
                />
              )}
            </>
          )}
        </View>
      </ScrollView>

      <View style={[styles.back, { top: insets.top + spacing.sm }]}>
        <IconButton label="Voltar" onPress={goBack} />
      </View>

      {details.slot && (
        <BookingBar
          authenticated={details.status === 'authenticated'}
          booking={details.booking}
          slot={details.slot}
          date={details.date}
          durationMinutes={details.durationMinutes}
          priceCents={details.priceCents}
          canConfirm={!!details.slot && !!details.pricing}
          onLayout={setBarHeight}
          onConfirm={details.onConfirm}
          onRecover={details.onRecover}
          onLogin={() => router.push('/login')}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.default },
  loading: { gap: spacing.lg },
  hero: { height: HERO_HEIGHT, backgroundColor: color.bg.muted },
  panel: {
    marginTop: -PANEL_OVERLAP,
    gap: spacing.lg,
    paddingTop: layout.screenMargin,
    paddingHorizontal: layout.screenMargin,
    borderTopLeftRadius: radius['2xl'],
    borderTopRightRadius: radius['2xl'],
    backgroundColor: color.bg.default,
  },
  back: { position: 'absolute', left: layout.screenMargin },
});
