import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Chip, Message } from '../../components/ui';
import type { Professional } from '../../services/catalog';
import { color, layout, spacing, typography } from '../../theme';

/** Seção "Profissional": chips roláveis com quem atende o serviço. */
export function ProfessionalPicker({
  professionals,
  selectedId,
  onChoose,
}: {
  professionals: Professional[];
  selectedId?: string;
  onChoose: (id: string) => void;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={[typography.h3, styles.primary]}>
          Selecione o profissional
        </Text>
        <Text style={[typography.bodySm, styles.hint]}>Escolha quem vai te atender</Text>
      </View>

      {professionals.length ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.bleed}
          contentContainerStyle={styles.row}
        >
          {professionals.map((item) => (
            <Chip
              key={item.id}
              label={item.name}
              selected={item.id === selectedId}
              onPress={() => onChoose(item.id)}
            />
          ))}
        </ScrollView>
      ) : (
        <Message text="Nenhum profissional atende este serviço no momento." />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  heading: { gap: spacing['2xs'] },
  primary: { color: color.text.primary },
  hint: { color: color.text.secondary },
  bleed: { marginHorizontal: -layout.screenMargin },
  row: { gap: spacing.sm, paddingHorizontal: layout.screenMargin },
});
