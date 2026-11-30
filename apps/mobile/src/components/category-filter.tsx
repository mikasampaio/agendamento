import { ScrollView } from 'react-native';
import type { Category } from '../services/catalog';
import { spacing } from '../theme';
import { Chip } from './ui';

/** Filtro de categoria (Chip Categoria 35:84): "Todos" mais as categorias ativas da unidade. */
export function CategoryFilter({
  categories,
  selectedId,
  onSelect,
}: {
  categories: Category[];
  selectedId?: string;
  onSelect: (id?: string) => void;
}) {
  if (!categories.length) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ gap: spacing.sm }}
    >
      <Chip
        label="Todos"
        selected={!selectedId}
        onPress={() => onSelect(undefined)}
        accessibilityLabel="Todas as categorias"
      />
      {categories.map((category) => (
        <Chip
          key={category.id}
          label={category.name}
          selected={selectedId === category.id}
          onPress={() => onSelect(category.id)}
        />
      ))}
    </ScrollView>
  );
}
