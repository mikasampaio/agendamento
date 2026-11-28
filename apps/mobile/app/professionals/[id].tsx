import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ServiceRow } from '../../src/cards';
import {
  type AvailabilityPolicy,
  availabilityRequest,
  type ProfessionalProfile,
  publicRequest,
  useCatalogQuery,
} from '../../src/catalog';
import { priceOn } from '../../src/promotions';
import { firstName } from '../../src/text';
import { color, layout, radius, shadow, spacing, typography } from '../../src/theme';
import { Button, goBack, IconButton, Message, SaveButton, Tabs } from '../../src/ui';
import { type Unit, UnitGate, unitPath } from '../../src/units';

/** Medidas fixas do Figma: altura da foto e quanto o painel sobe sobre ela. */
const HERO_HEIGHT = 320;
const PANEL_OVERLAP = 28;
const BUTTON_LG_HEIGHT = 56;

type Tab = 'services' | 'bio';

export default function ProfessionalDetails() {
  return <UnitGate>{(unit) => <ProfessionalContent unit={unit} />}</UnitGate>;
}

function ProfessionalContent({ unit }: { unit: Unit }) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('services');
  const [choice, setChoice] = useState<string | null>(null);
  const query = useCatalogQuery(unitPath(`professional-${id}`, unit.id), async (signal) => {
    const [professional, policy] = await Promise.all([
      publicRequest<ProfessionalProfile>(`professionals/${id}`, signal),
      availabilityRequest<AvailabilityPolicy>(unitPath('policy', unit.id), signal),
    ]);

    return { professional, policy };
  });

  const professional = query.data?.professional;
  // Mantém a escolha só se o serviço continuar reservável após atualizar; senão, o primeiro.
  const selectedId =
    professional?.services.find((service) => service.id === choice)?.id ??
    professional?.services[0]?.id;
  const barHeight = BUTTON_LG_HEIGHT + spacing.lg * 2 + insets.bottom;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: barHeight + spacing.xl }}>
        <View style={styles.hero} />
        <View style={styles.panel}>
          {query.isPending && <ActivityIndicator accessibilityLabel="Carregando profissional" />}

          {query.isError && (
            <View style={styles.notice}>
              <Message text={query.error.message} />
              <Button
                title="Tentar novamente"
                variant="outline"
                size="md"
                disabled={query.isFetching}
                onPress={() => void query.refetch()}
              />
            </View>
          )}

          {professional && query.data && (
            <>
              <Text accessibilityRole="header" style={[typography.h2, styles.primary]}>
                {professional.name}
              </Text>
              <Tabs<Tab>
                tabs={[
                  { value: 'services', label: 'Serviços' },
                  { value: 'bio', label: 'Bio' },
                ]}
                value={tab}
                onChange={setTab}
              />
              {tab === 'services' ? (
                <View style={styles.list}>
                  {professional.services.map((service) => (
                    <ServiceRow
                      key={service.id}
                      name={service.name}
                      durationMinutes={service.durationMinutes}
                      listPriceCents={service.priceCents}
                      priceCents={priceOn(service, query.data.policy.today)}
                      selected={service.id === selectedId}
                      accessibilityHint="Seleciona o serviço para agendar"
                      onPress={() => setChoice(service.id)}
                    />
                  ))}
                </View>
              ) : (
                <Text style={[typography.bodyMd, styles.secondary]}>
                  {professional.bio || 'Sem apresentação.'}
                </Text>
              )}
            </>
          )}
        </View>
      </ScrollView>

      <View style={[styles.topActions, { top: insets.top + spacing.sm }]}>
        <IconButton label="Voltar" onPress={goBack} />
        {professional && <SaveButton size="lg" />}
      </View>

      {professional && (
        <View style={[styles.bar, { paddingBottom: insets.bottom + spacing.lg }]}>
          <Button
            title={`Agendar com ${firstName(professional.name)}`}
            disabled={!selectedId}
            onPress={() =>
              selectedId &&
              router.push({
                pathname: '/services/[id]',
                params: { id: selectedId, professionalId: professional.id },
              })
            }
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.default },
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  hero: { height: HERO_HEIGHT, backgroundColor: color.bg.muted },
  panel: {
    marginTop: -PANEL_OVERLAP,
    gap: spacing.lg + spacing.xs,
    paddingTop: spacing.xl,
    paddingHorizontal: layout.screenMargin,
    borderTopLeftRadius: PANEL_OVERLAP,
    borderTopRightRadius: PANEL_OVERLAP,
    backgroundColor: color.bg.default,
  },
  notice: { gap: spacing.sm },
  list: { gap: spacing.lg + spacing.xs },
  topActions: {
    position: 'absolute',
    left: layout.screenMargin,
    right: layout.screenMargin,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: spacing.lg,
    paddingHorizontal: layout.screenMargin,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: color.bg.surface,
    ...shadow.lg,
  },
});
