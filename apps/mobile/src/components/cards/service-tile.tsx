import { Plus } from 'lucide-react-native';
import { Pressable, type StyleProp, Text, View, type ViewStyle } from 'react-native';
import { typography } from '../../theme';
import { Price } from '../price';
import { SaveButton } from '../ui';
import { ICON_MD, Photo, ROUND_MD, RoundIcon, styles } from './shared';

/** Card Serviço List (19:337): grade da Home. */
export function ServiceTile({
  name,
  durationMinutes,
  listPriceCents,
  priceCents,
  imageUrl,
  onPress,
  style,
}: {
  name: string;
  durationMinutes: number;
  listPriceCents: number;
  priceCents: number;
  imageUrl?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.tile, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${durationMinutes} minutos`}
        accessibilityHint="Abre os detalhes do serviço"
        onPress={onPress}
        style={styles.tileContent}
      >
        <Photo imageUrl={imageUrl} style={styles.tilePhoto} />
        <View style={styles.tileInfo}>
          <Text style={[typography.bodySm, styles.primary]} numberOfLines={1}>
            {name}
          </Text>
          <Text style={[typography.bodyXs, styles.muted]}>{durationMinutes} min</Text>
          <View style={styles.tileFooter}>
            <Price
              listPriceCents={listPriceCents}
              priceCents={priceCents}
              style={[typography.h4, styles.primary, styles.tilePrice]}
            />
            <RoundIcon icon={Plus} size={ROUND_MD} iconSize={ICON_MD} />
          </View>
        </View>
      </Pressable>
      <View style={styles.saveTile}>
        <SaveButton />
      </View>
    </View>
  );
}
