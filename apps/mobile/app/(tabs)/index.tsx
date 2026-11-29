import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProfessionalCard, ServiceTile } from '../../src/components/cards';
import {
  BOTTOM_NAV_SPACE,
  Button,
  Grid,
  Message,
  SearchInput,
  Section,
} from '../../src/components/ui';
import { Greeting, Hero, UnitBar } from '../../src/features/home';
import { useCatalogQuery } from '../../src/hooks';
import { useOnboardingSeen } from '../../src/lib/onboarding';
import { fromPrice, priceOn } from '../../src/lib/promotions';
import { matchesSearch } from '../../src/lib/text';
import {
  type AvailabilityPolicy,
  availabilityRequest,
  demoStatus,
  type ProfessionalSummary,
  publicRequest,
  type Service,
} from '../../src/services/catalog';
import { useSession } from '../../src/session';
import { color, layout, spacing } from '../../src/theme';
import { type Unit, UnitGate, unitPath, useUnits } from '../../src/units';

export default function Home() {
  const { status } = useSession();
  const seen = useOnboardingSeen();

  // Espera saber se há sessão: o Onboarding é só para quem não entrou e ainda não o viu.
  if (seen === null || (!seen && status === 'loading'))
    return <ActivityIndicator style={styles.loading} accessibilityLabel="Carregando" />;

  if (!seen && status === 'anonymous') return <Redirect href="/onboarding" />;

  return <UnitGate>{(unit) => <HomeContent unit={unit} />}</UnitGate>;
}

function HomeContent({ unit }: { unit: Unit }) {
  const insets = useSafeAreaInsets();
  const { status, user, client, message } = useSession();
  const [search, setSearch] = useState('');
  const demo = useCatalogQuery('demo-status', (signal) => demoStatus(signal));
  const { units } = useUnits();
  const query = useCatalogQuery(unitPath('home', unit.id), async (signal) => {
    const [services, professionals, policy] = await Promise.all([
      publicRequest<Service[]>(unitPath('services', unit.id), signal),
      publicRequest<ProfessionalSummary[]>(unitPath('professionals', unit.id), signal),
      availabilityRequest<AvailabilityPolicy>(unitPath('policy', unit.id), signal),
    ]);

    return { services, professionals, policy };
  });

  const services = query.data?.services.filter((service) => matchesSearch(service.name, search));
  const professionals = query.data?.professionals.filter((professional) =>
    matchesSearch(professional.name, search),
  );

  return (
    <View style={styles.screen}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + BOTTOM_NAV_SPACE },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching}
            onRefresh={() => void query.refetch()}
            colors={[color.action.primary]}
            tintColor={color.action.primary}
          />
        }
      >
        <Greeting name={user?.name} />

        <UnitBar name={unit.name} canSwitch={units.length > 1} />

        {demo.data?.readOnly && (
          <Message text="Demonstração pública somente leitura. Use a conta de cliente do README. Alterações e cadastro estão disponíveis na execução local." />
        )}

        {status === 'error' && (
          <View style={styles.notice}>
            <Message text={message} />
            <Button
              title="Verificar sessão novamente"
              variant="outline"
              size="md"
              onPress={() => void client.restore()}
            />
          </View>
        )}

        <SearchInput
          placeholder="Buscar serviço ou profissional"
          value={search}
          onChangeText={setSearch}
        />

        <Hero />

        {query.isPending && <ActivityIndicator accessibilityLabel="Carregando catálogo" />}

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

        {query.data && services && professionals && (
          <>
            <Section title="Serviços">
              {services.length ? (
                <Grid
                  items={services}
                  keyOf={(service) => service.id}
                  render={(service) => (
                    <ServiceTile
                      name={service.name}
                      durationMinutes={service.durationMinutes}
                      listPriceCents={service.priceCents}
                      priceCents={priceOn(service, query.data.policy.today)}
                      onPress={() =>
                        router.push({ pathname: '/services/[id]', params: { id: service.id } })
                      }
                    />
                  )}
                />
              ) : (
                <Message
                  text={
                    search ? 'Nenhum serviço encontrado.' : 'Nenhum serviço disponível no momento.'
                  }
                />
              )}
            </Section>

            <Section title="Profissionais" action={{ href: '/professionals', label: 'Ver todos' }}>
              {professionals.length ? (
                <FlatList
                  contentContainerStyle={{ gap: spacing.md }}
                  data={professionals}
                  keyExtractor={(professional) => professional.id}
                  renderItem={({ item: professional }) => {
                    const open = () =>
                      router.push({
                        pathname: '/professionals/[id]',
                        params: { id: professional.id },
                      });

                    return (
                      <ProfessionalCard
                        name={professional.name}
                        bio={professional.bio}
                        fromPriceCents={fromPrice(
                          professional.serviceIds,
                          query.data.services,
                          query.data.policy.today,
                        )}
                        onPress={open}
                        onBook={open}
                      />
                    );
                  }}
                />
              ) : (
                <Message
                  text={
                    search
                      ? 'Nenhum profissional encontrado.'
                      : 'Nenhum profissional disponível no momento.'
                  }
                />
              )}
            </Section>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.default },
  loading: { flex: 1, backgroundColor: color.bg.default },
  content: { gap: spacing.lg + spacing.xs, paddingHorizontal: layout.screenMargin },
  notice: { gap: spacing.sm },
});
