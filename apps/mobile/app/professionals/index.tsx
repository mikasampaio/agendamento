import { router } from 'expo-router';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProfessionalCardSkeleton } from '../../src/components/cards';
import { RetryNotice } from '../../src/components/retry-notice';
import { goBack, Grid, IconButton, SearchInput } from '../../src/components/ui';
import { ProfessionalsGrid, useProfessionals } from '../../src/features/professionals';
import { color, layout, spacing, typography } from '../../src/theme';
import { type Unit, UnitGate } from '../../src/units';

export default function Professionals() {
  return <UnitGate>{(unit) => <ProfessionalsContent unit={unit} />}</UnitGate>;
}

function ProfessionalsContent({ unit }: { unit: Unit }) {
  const insets = useSafeAreaInsets();
  const professionals = useProfessionals(unit);

  return (
    <View style={styles.screen}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xl },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={professionals.query.isRefetching}
            onRefresh={professionals.onRetry}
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

        <SearchInput
          placeholder="Buscar profissional"
          value={professionals.search}
          onChangeText={professionals.onSearch}
        />

        {professionals.query.isPending && (
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Carregando profissionais"
          >
            <Grid
              items={[0, 1, 2, 3]}
              keyOf={(item) => String(item)}
              render={() => <ProfessionalCardSkeleton />}
              gap={spacing.sm}
            />
          </View>
        )}

        {professionals.query.isError && (
          <RetryNotice
            message={professionals.query.error.message}
            disabled={professionals.query.isFetching}
            onRetry={professionals.onRetry}
          />
        )}

        {professionals.query.data && professionals.professionals && (
          <ProfessionalsGrid
            professionals={professionals.professionals}
            services={professionals.services}
            today={professionals.query.data.policy.today}
            search={professionals.search}
            onOpen={(id) => router.push({ pathname: '/professionals/[id]', params: { id } })}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.default },
  content: { gap: spacing.lg + spacing.xs, paddingHorizontal: layout.screenMargin },
  primary: { color: color.text.primary },
  muted: { color: color.text.muted },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
