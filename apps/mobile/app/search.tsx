import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CategoryFilter } from '../src/components/category-filter';
import { RetryNotice } from '../src/components/retry-notice';
import { goBack, IconButton, SearchInput } from '../src/components/ui';
import { SearchResults, useSearch } from '../src/features/search';
import { color, layout, spacing } from '../src/theme';
import { type Unit, UnitGate } from '../src/units';

export default function Search() {
  return <UnitGate>{(unit) => <SearchContent unit={unit} />}</UnitGate>;
}

function SearchContent({ unit }: { unit: Unit }) {
  const insets = useSafeAreaInsets();
  const { query, search, category, services, professionals, onSearch, onCategory, onRetry } =
    useSearch(unit);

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
            refreshing={query.isRefetching}
            onRefresh={onRetry}
            colors={[color.action.primary]}
            tintColor={color.action.primary}
          />
        }
      >
        <View style={styles.header}>
          <IconButton label="Voltar" onPress={goBack} />
          <View style={styles.field}>
            <SearchInput
              autoFocus
              placeholder="Buscar serviço ou profissional"
              value={search}
              onChangeText={onSearch}
            />
          </View>
        </View>

        {query.data && (
          <CategoryFilter
            categories={query.data.categories}
            selectedId={category}
            onSelect={onCategory}
          />
        )}

        {query.isPending && <ActivityIndicator accessibilityLabel="Carregando catálogo" />}

        {query.isError && (
          <RetryNotice
            message={query.error.message}
            disabled={query.isFetching}
            onRetry={onRetry}
          />
        )}

        {query.data && services && professionals && (
          <SearchResults
            services={services}
            professionals={professionals}
            allServices={query.data.services}
            today={query.data.policy.today}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.default },
  content: { gap: spacing.lg + spacing.xs, paddingHorizontal: layout.screenMargin },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  field: { flex: 1 },
});
