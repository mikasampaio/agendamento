import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProfessionalCard, ServiceTile } from '../../src/components/cards';
import { CategoryFilter } from '../../src/components/category-filter';
import {
  BOTTOM_NAV_SPACE,
  Button,
  Grid,
  Message,
  SearchInput,
  Section,
} from '../../src/components/ui';
import { CatalogSkeleton, Greeting, Hero } from '../../src/features/home';
import { useCatalogQuery } from '../../src/hooks';
import { useOnboardingSeen } from '../../src/lib/onboarding';
import { fromPrice, priceOn } from '../../src/lib/promotions';
import { demoStatus, getHome } from '../../src/services/catalog';
import { useSession } from '../../src/session';
import { color, layout, spacing } from '../../src/theme';
import { type Unit, UnitGate, unitPath, useUnits } from '../../src/units';

export default function Home() {
  const { status } = useSession();
  const seen = useOnboardingSeen();

  // Espera saber se há sessão: o Onboarding é só para quem não entrou e ainda não o viu.
  if (seen === null || (!seen && status === 'loading')) return <HomeSkeleton />;

  if (!seen && status === 'anonymous') return <Redirect href="/onboarding" />;

  return <UnitGate fallback={<HomeSkeleton />}>{(unit) => <HomeContent unit={unit} />}</UnitGate>;
}

/** Esqueleto da Home inteira: cobre os portões (sessão/onboarding e unidades) antes do catálogo. */
function HomeSkeleton() {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + BOTTOM_NAV_SPACE },
        ]}
      >
        <Greeting />

        <View pointerEvents="none">
          <SearchInput placeholder="Buscar serviço ou profissional" editable={false} />
        </View>

        <Hero />

        <CatalogSkeleton />
      </ScrollView>
    </View>
  );
}

function HomeContent({ unit }: { unit: Unit }) {
  const insets = useSafeAreaInsets();
  const { status, user, client, message } = useSession();
  const [category, setCategory] = useState<string>();
  const demo = useCatalogQuery('demo-status', (signal) => demoStatus(signal));
  useUnits();
  const query = useCatalogQuery(unitPath('home', unit.id), (signal) => getHome(unit.id, signal));

  // shortcut: filtra categoria em memória (a Home já carrega todos os serviços); usar o
  // parâmetro `categoryId` da API quando o catálogo da unidade crescer.
  const services = query.data?.services.filter(
    (service) => !category || service.categoryId === category,
  );
  const professionals = query.data?.professionals;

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

        {/* <UnitBar name={unit.name} canSwitch={units.length > 1} /> */}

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

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Buscar serviço ou profissional"
          accessibilityHint="Abre a busca"
          onPress={() => router.push('/search')}
        >
          <View pointerEvents="none">
            <SearchInput placeholder="Buscar serviço ou profissional" editable={false} />
          </View>
        </Pressable>

        {query.data && (
          <CategoryFilter
            categories={query.data.categories}
            selectedId={category}
            onSelect={setCategory}
          />
        )}

        <Hero />

        {query.isPending && <CatalogSkeleton />}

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
                    category
                      ? 'Nenhum serviço nesta categoria.'
                      : 'Nenhum serviço disponível no momento.'
                  }
                />
              )}
            </Section>

            <Section title="Profissionais" action={{ href: '/professionals', label: 'Ver todos' }}>
              {professionals.length ? (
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
                        fromPriceCents={fromPrice(
                          professional.serviceIds,
                          query.data.services,
                          query.data.policy.today,
                        )}
                        onPress={open}
                        onBook={open}
                      />
                    );
                  })}
                </View>
              ) : (
                <Message text="Nenhum profissional disponível no momento." />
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
  content: { gap: spacing.lg + spacing.xs, paddingHorizontal: layout.screenMargin },
  notice: { gap: spacing.sm },
});
