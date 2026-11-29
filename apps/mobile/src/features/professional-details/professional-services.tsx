import { StyleSheet, View } from 'react-native';
import { ServiceRow } from '../../components/cards';
import { priceOn } from '../../lib/promotions';
import type { Service } from '../../services/catalog';

/** Fora da escala (61:606): espaçamento entre os cards de serviço. */
const CARD_GAP = 18;

/** Aba "Serviços" do perfil: lista reservável com o serviço escolhido destacado. */
export function ProfessionalServices({
  services,
  today,
  selectedId,
  onSelect,
}: {
  services: Service[];
  today: string;
  selectedId?: string;
  onSelect: (id: string) => void;
}) {
  return (
    <View style={styles.list}>
      {services.map((service) => (
        <ServiceRow
          key={service.id}
          name={service.name}
          durationMinutes={service.durationMinutes}
          listPriceCents={service.priceCents}
          priceCents={priceOn(service, today)}
          selected={service.id === selectedId}
          accessibilityHint="Seleciona o serviço para agendar"
          onPress={() => onSelect(service.id)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: CARD_GAP },
});
