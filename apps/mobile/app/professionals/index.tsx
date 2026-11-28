import { router, Stack } from 'expo-router';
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
import { ProfessionalCard } from '../../src/cards';
import {
  type AvailabilityPolicy,
  availabilityRequest,
  type ProfessionalSummary,
  publicRequest,
  type Service,
  useCatalogQuery,
} from '../../src/catalog';
import { fromPrice } from '../../src/promotions';
import { matchesSearch } from '../../src/text';
import { color, layout, spacing, typography } from '../../src/theme';
import {
  BOTTOM_NAV_SPACE,
  BottomNav,
  Button,
  Grid,
  goBack,
  IconButton,
  Message,
  SearchInput,
} from '../../src/ui';
import { type Unit, UnitGate, unitPath } from '../../src/units';

export default function Professionals() {
  return <UnitGate>{(unit) => <ProfessionalsContent unit={unit} />}</UnitGate>;
}

function ProfessionalsContent({ unit }: { unit: Unit }) {
  const insets = useSafeAreaInsets();
  const [search, setSearch] = useState('');
  const query = useCatalogQuery(unitPath('professionals', unit.id), async (signal) => {
    const [professionals, services, policy] = await Promise.all([
      publicRequest<ProfessionalSummary[]>(unitPath('professionals', unit.id), signal),
      publicRequest<Service[]>(unitPath('services', unit.id), signal),
      availabilityRequest<AvailabilityPolicy>(unitPath('policy', unit.id), signal),
    ]);

    return { professionals, services, policy };
  });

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
          { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + BOTTOM_NAV_SPACE },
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
        <View style={styles.header}>
          <IconButton label="Voltar" onPress={goBack} />
          <View>
            <Text accessibilityRole="header" style={[typography.h2, styles.primary]}>
              Profissionais
            </Text>
            <Text style={[typography.bodySm, styles.muted]}>Escolha com quem você quer cortar</Text>
          </View>
        </View>

        <SearchInput placeholder="Buscar profissional" value={search} onChangeText={setSearch} />

        {query.isPending && <ActivityIndicator accessibilityLabel="Carregando profissionais" />}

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

        {query.data &&
          professionals &&
          (professionals.length ? (
            <Grid
              items={professionals}
              keyOf={(professional) => professional.id}
              render={(professional) => {
                const open = () =>
                  router.push({ pathname: '/professionals/[id]', params: { id: professional.id } });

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
          ))}
      </ScrollView>
      <BottomNav active="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.default },
  content: { gap: spacing.lg + spacing.xs, paddingHorizontal: layout.screenMargin },
  primary: { color: color.text.primary },
  muted: { color: color.text.muted },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  notice: { gap: spacing.sm },
});
