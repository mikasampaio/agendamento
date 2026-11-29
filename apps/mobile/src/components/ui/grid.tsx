import type { ReactNode } from 'react';
import { View } from 'react-native';
import { spacing } from '../../theme';
import { styles } from './styles';

/** Grade de duas colunas com gap de 16; a última linha ímpar mantém a largura da coluna. */
export function Grid<T>({
  items,
  keyOf,
  render,
  gap = spacing.lg,
}: {
  items: readonly T[];
  keyOf: (item: T) => string;
  render: (item: T) => ReactNode;
  gap?: number;
}) {
  const rows: T[][] = [];

  for (let index = 0; index < items.length; index += 2) rows.push(items.slice(index, index + 2));

  return (
    <View style={[styles.grid, { gap }]}>
      {rows.map((row) => (
        <View key={row.map(keyOf).join()} style={[styles.gridRow, { gap }]}>
          {row.map((item) => (
            <View key={keyOf(item)} style={styles.gridCell}>
              {render(item)}
            </View>
          ))}
          {row.length === 1 && <View style={styles.gridCell} />}
        </View>
      ))}
    </View>
  );
}
