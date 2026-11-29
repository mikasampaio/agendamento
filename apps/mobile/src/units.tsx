import { useQuery } from '@tanstack/react-query';
import { Redirect } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button, Message } from './components/ui';
import { publicRequest } from './services/catalog';
import { spacing } from './theme';

/** `GET /catalog/units`: unidades ativas da rede. */
export type Unit = { id: number; name: string; address: string; phone: string; timezone: string };

type UnitState = {
  units: Unit[];
  /** Unidade escolhida; nula enquanto carrega ou quando a rede tem várias e nenhuma foi escolhida. */
  unit: Unit | null;
  setUnitId: (unitId: number) => void;
  query: ReturnType<typeof useUnitsQuery>;
  /** A escolha salva ainda está sendo lida do aparelho. */
  restoring: boolean;
};

// O ID da unidade é público (não identifica o cliente), por isso pode ficar salvo no aparelho.
const STORAGE_KEY = 'selected-unit-id';

const UnitContext = createContext<UnitState | null>(null);

const useUnitsQuery = () =>
  useQuery({
    queryKey: ['public-units'],
    queryFn: ({ signal }) => publicRequest<Unit[]>('units', signal),
  });

/** Unidades da rede e a escolhida. Com uma só unidade ativa, ela é usada sem perguntar. */
export function UnitProvider({ children }: { children: ReactNode }) {
  const query = useUnitsQuery();
  const [selected, setSelected] = useState<number | null>(null);
  const [restoring, setRestoring] = useState(true);
  const units = query.data ?? [];
  const unit = units.find((item) => item.id === selected) ?? (units.length === 1 ? units[0] : null);

  useEffect(() => {
    SecureStore.getItemAsync(STORAGE_KEY)
      .then((value) => {
        if (value) setSelected(Number(value));
      })
      .catch(() => undefined)
      .finally(() => setRestoring(false));
  }, []);

  const setUnitId = (unitId: number) => {
    setSelected(unitId);
    void SecureStore.setItemAsync(STORAGE_KEY, String(unitId)).catch(() => undefined);
  };

  return <UnitContext value={{ units, unit, setUnitId, query, restoring }}>{children}</UnitContext>;
}

export function useUnits(): UnitState {
  const state = useContext(UnitContext);

  if (!state) throw new Error('UnitProvider ausente');

  return state;
}

/** Consulta pública restrita à unidade, no formato aceito pela API. */
export const unitPath = (path: string, unitId: number) =>
  `${path}${path.includes('?') ? '&' : '?'}unitId=${unitId}`;

/**
 * Exibe o conteúdo só com unidade escolhida; sem escolha, leva à lista de unidades. Cobre também
 * telas abertas diretamente por link.
 */
export function UnitGate({ children }: { children: (unit: Unit) => ReactNode }) {
  const { unit, query, restoring } = useUnits();

  if (query.isPending || restoring)
    return (
      <View style={styles.center}>
        <ActivityIndicator accessibilityLabel="Carregando unidades" />
      </View>
    );

  if (query.isError)
    return (
      <View style={styles.center}>
        <Message text={query.error.message} />
        <Button
          title="Tentar novamente"
          variant="outline"
          size="md"
          disabled={query.isFetching}
          onPress={() => void query.refetch()}
        />
      </View>
    );

  if (!unit) return <Redirect href="/units" />;

  return children(unit);
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', gap: spacing.sm, padding: spacing.xl },
});
