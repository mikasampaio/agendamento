import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UnitRow, UnitRowSkeleton } from '../src/components/cards';
import { Button, goBack, IconButton, Message } from '../src/components/ui';
import { color, layout, spacing, typography } from '../src/theme';
import { useUnits } from '../src/units';

/** Escolha da unidade da rede: catálogo, profissionais e horários passam a ser dela. */
export default function Units() {
  const insets = useSafeAreaInsets();
  const { units, unit, setUnitId, query } = useUnits();

  const choose = (unitId: number) => {
    setUnitId(unitId);
    goBack();
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.xl },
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
          {unit && <IconButton label="Voltar" onPress={goBack} />}
          <View style={styles.title}>
            <Text accessibilityRole="header" style={[typography.h2, styles.primary]}>
              Unidades
            </Text>
            <Text style={[typography.bodySm, styles.muted]}>
              Escolha onde você quer ser atendido
            </Text>
          </View>
        </View>

        {query.isPending && (
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Carregando unidades"
            style={styles.list}
          >
            {[0, 1, 2].map((item) => (
              <UnitRowSkeleton key={item} />
            ))}
          </View>
        )}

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
          (units.length ? (
            <View style={styles.list}>
              {units.map((item) => (
                <UnitRow
                  key={item.id}
                  name={item.name}
                  address={item.address}
                  selected={item.id === unit?.id}
                  onPress={() => choose(item.id)}
                />
              ))}
            </View>
          ) : (
            <Message text="Nenhuma unidade disponível no momento." />
          ))}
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
  title: { flex: 1 },
  notice: { gap: spacing.sm },
  list: { gap: spacing.md },
});
