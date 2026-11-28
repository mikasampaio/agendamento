import { Link, Redirect, router, Stack } from 'expo-router';
import { MapPin } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FotoFlor from '../assets/shapes/foto-flor.svg';
import { ProfessionalCard, ServiceTile } from '../src/cards';
import {
  type AvailabilityPolicy,
  availabilityRequest,
  demoStatus,
  type ProfessionalSummary,
  publicRequest,
  type Service,
  useCatalogQuery,
} from '../src/catalog';
import { useOnboardingSeen } from '../src/onboarding';
import { fromPrice, priceOn } from '../src/promotions';
import { useSession } from '../src/session';
import { firstName, matchesSearch } from '../src/text';
import { color, layout, radius, spacing, typography } from '../src/theme';
import { BOTTOM_NAV_SPACE, BottomNav, Button, Grid, Message, SearchInput } from '../src/ui';
import { type Unit, UnitGate, unitPath, useUnits } from '../src/units';

/** Medidas fixas do Figma: card do carrossel (o 3º corta na borda) e flor do hero. */
const CAROUSEL_CARD_WIDTH = 167;
const HERO_FLOWER_SIZE = 104;
const UNIT_ICON_SIZE = 16;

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
      <Stack.Screen options={{ headerShown: false }} />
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
        <View style={styles.greeting}>
          <Text accessibilityRole="header" style={[typography.displaySm, styles.primary]}>
            {user ? `Olá, ${firstName(user.name)} 👋` : 'Olá 👋'}
          </Text>
          <Text style={[typography.bodySm, styles.secondary]}>
            Bora garantir seu próximo corte?
          </Text>
        </View>

        <View style={styles.unit}>
          <MapPin size={UNIT_ICON_SIZE} color={color.text.brand} />
          <Text style={[typography.labelMd, styles.primary, styles.unitName]} numberOfLines={1}>
            {unit.name}
          </Text>
          {units.length > 1 && (
            <Link
              href="/units"
              accessibilityLabel={`Unidade ${unit.name}. Trocar unidade`}
              style={[typography.labelMd, styles.brand]}
            >
              Trocar
            </Link>
          )}
        </View>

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

        <View style={styles.hero}>
          <View style={styles.heroText}>
            <Text style={[typography.displayHero, styles.accent]}>
              Cortes clássicos,{'\n'}visual moderno
            </Text>
            <Button
              title="Agendar agora"
              size="md"
              onPress={() => router.push('/professionals')}
              style={styles.heroButton}
            />
          </View>
          <FotoFlor width={HERO_FLOWER_SIZE} height={HERO_FLOWER_SIZE} />
        </View>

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
            <View style={styles.section}>
              <Text accessibilityRole="header" style={[typography.displayXs, styles.primary]}>
                Serviços
              </Text>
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
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text accessibilityRole="header" style={[typography.displayXs, styles.primary]}>
                  Profissionais
                </Text>
                <Link href="/professionals" style={[typography.labelMd, styles.brand]}>
                  Ver todos
                </Link>
              </View>
              {professionals.length ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.carousel}
                  contentContainerStyle={styles.carouselContent}
                >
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
                        style={styles.carouselCard}
                      />
                    );
                  })}
                </ScrollView>
              ) : (
                <Message
                  text={
                    search
                      ? 'Nenhum profissional encontrado.'
                      : 'Nenhum profissional disponível no momento.'
                  }
                />
              )}
            </View>
          </>
        )}
      </ScrollView>
      <BottomNav active="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.default },
  loading: { flex: 1, backgroundColor: color.bg.default },
  content: { gap: spacing.lg + spacing.xs, paddingHorizontal: layout.screenMargin },
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  brand: { color: color.text.brand },
  accent: { color: color.text.accent },
  greeting: { gap: spacing['2xs'] },
  unit: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  unitName: { flex: 1 },
  notice: { gap: spacing.sm },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.lg + spacing.xs,
    paddingLeft: spacing.lg + spacing.xs,
    paddingRight: spacing.lg,
    overflow: 'hidden',
    borderRadius: radius.xl,
    backgroundColor: color.bg.inverse,
  },
  heroText: { flex: 1, gap: spacing.md + spacing['2xs'] },
  heroButton: { alignSelf: 'flex-start' },
  section: { gap: spacing.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  carousel: { marginHorizontal: -layout.screenMargin },
  carouselContent: { gap: spacing.lg, paddingHorizontal: layout.screenMargin },
  carouselCard: { width: CAROUSEL_CARD_WIDTH },
});
