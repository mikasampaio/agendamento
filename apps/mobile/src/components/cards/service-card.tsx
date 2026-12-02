import { Plus } from 'lucide-react-native';
import { Pressable, type StyleProp, Text, View, type ViewStyle } from 'react-native';
import { spacing, typography } from '../../theme';
import { Price } from '../price';
import { SaveButton } from '../ui';
import { ICON_SM, Photo, ROUND_SM, RoundIcon, styles } from './shared';

/** Card Serviço grande: adapta o Card Profissional Grid (59:127) ao serviço, para a busca geral. */
export function ServiceCard({
  name,
  description,
  durationMinutes,
  listPriceCents,
  priceCents,
  imageUrl,
  onPress,
  style,
}: {
  name: string;
  description: string;
  durationMinutes: number;
  listPriceCents: number;
  priceCents: number;
  imageUrl?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.professional, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${durationMinutes} minutos`}
        accessibilityHint="Abre os detalhes do serviço"
        onPress={onPress}
        style={styles.professionalContent}
      >
        <Photo imageUrl={imageUrl} style={styles.professionalPhoto} />
        <View style={styles.professionalInfo}>
          <View style={{ gap: spacing.xs }}>
            <Text style={[typography.labelLg, styles.primary]} numberOfLines={1}>
              {name}
            </Text>
            <Text style={[typography.bodyXs, styles.muted]} numberOfLines={1}>
              {description ? `${description} · ${durationMinutes} min` : `${durationMinutes} min`}
            </Text>
          </View>

          <View style={styles.professionalFooter}>
            <Price
              listPriceCents={listPriceCents}
              priceCents={priceCents}
              style={[typography.labelLg, styles.brand]}
            />

            <RoundIcon icon={Plus} size={ROUND_SM} iconSize={ICON_SM} />
          </View>
        </View>
      </Pressable>
      <View style={styles.saveProfessional}>
        <SaveButton size="sm" />
      </View>
    </View>
  );
}
