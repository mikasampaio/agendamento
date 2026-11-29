import { Link } from 'expo-router';
import { MapPin } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { color, spacing, typography } from '../../theme';

/** Fora da escala: ícone de localização da barra de unidade (Figma). */
const UNIT_ICON_SIZE = 16;

/** Unidade atual da Home, com atalho para trocar quando a rede tem mais de uma. */
export function UnitBar({ name, canSwitch }: { name: string; canSwitch: boolean }) {
  return (
    <View style={styles.unit}>
      <MapPin size={UNIT_ICON_SIZE} color={color.text.brand} />
      <Text style={[typography.labelMd, styles.primary, styles.unitName]} numberOfLines={1}>
        {name}
      </Text>
      {canSwitch && (
        <Link
          href="/units"
          accessibilityLabel={`Unidade ${name}. Trocar unidade`}
          style={[typography.labelMd, styles.brand]}
        >
          Trocar
        </Link>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  unit: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  unitName: { flex: 1 },
  primary: { color: color.text.primary },
  brand: { color: color.text.brand },
});
