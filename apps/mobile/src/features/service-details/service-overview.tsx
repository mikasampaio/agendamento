import { MapPin, Phone } from 'lucide-react-native';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Price } from '../../components/price';
import { color, spacing, typography } from '../../theme';
import type { Unit } from '../../units';
import { ContactButton } from './contact-button';

/** Topo da tela de serviço: nome, descrição, preço e atalhos para ligar e ver a unidade no mapa. */
export function ServiceOverview({
  unit,
  name,
  description,
  listPriceCents,
  priceCents,
}: {
  unit: Unit;
  name: string;
  description: string;
  listPriceCents: number;
  priceCents: number;
}) {
  return (
    <View style={styles.title}>
      <Text accessibilityRole="header" style={[typography.h2, styles.primary]}>
        {name}
      </Text>

      {!!description && <Text style={[typography.bodySm, styles.secondary]}>{description}</Text>}

      <View style={styles.between}>
        <Price
          listPriceCents={listPriceCents}
          priceCents={priceCents}
          style={[typography.displaySm, styles.brand]}
        />
        <View style={styles.contacts}>
          <ContactButton
            icon={Phone}
            label={`Ligar para ${unit.name}`}
            onPress={() => void Linking.openURL(`tel:${unit.phone.replace(/\D/g, '')}`)}
          />
          <ContactButton
            icon={MapPin}
            label={`Ver ${unit.address} no mapa`}
            onPress={() =>
              void Linking.openURL(
                `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(unit.address)}`,
              )
            }
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { gap: spacing.sm },
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  brand: { color: color.text.brand },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  contacts: { flexDirection: 'row', gap: spacing.sm },
});
