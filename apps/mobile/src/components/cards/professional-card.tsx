import { Plus } from 'lucide-react-native';
import { Pressable, type StyleProp, Text, View, type ViewStyle } from 'react-native';
import { money } from '../../services/catalog';
import { spacing, typography } from '../../theme';
import { SaveButton } from '../ui';
import { ICON_SM, Photo, ROUND_SM, RoundIcon, styles } from './shared';

/** Card Profissional Grid (59:127): foto dominante, nome, bio em uma linha e preço inicial. */
export function ProfessionalCard({
  name,
  bio,
  fromPriceCents,
  imageUrl,
  onPress,
  onBook,
  style,
}: {
  name: string;
  bio: string;
  fromPriceCents?: number;
  imageUrl?: string;
  onPress: () => void;
  onBook: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.professional, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityHint="Abre o perfil do profissional"
        onPress={onPress}
        style={styles.professionalContent}
      >
        <Photo imageUrl={imageUrl} style={styles.professionalPhoto} />
        <View style={styles.professionalInfo}>
          <View style={{ gap: spacing.xs }}>
            <Text style={[typography.labelLg, styles.primary]} numberOfLines={1}>
              {name}
            </Text>
            {!!bio && (
              <Text style={[typography.bodyXs, styles.primary]} numberOfLines={1}>
                {bio}
              </Text>
            )}
          </View>

          <View style={styles.professionalFooter}>
            {fromPriceCents !== undefined && (
              <View style={styles.inline}>
                <Text style={[typography.bodyXs, styles.primary]}>a partir de</Text>
                <Text style={[typography.labelMd, styles.brand]}>{money(fromPriceCents)}</Text>
              </View>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Agendar com ${name}`}
              hitSlop={spacing.sm}
              onPress={onBook}
            >
              <RoundIcon icon={Plus} size={ROUND_SM} iconSize={ICON_SM} />
            </Pressable>
          </View>
        </View>
      </Pressable>
      <View style={styles.saveProfessional}>
        <SaveButton size="sm" />
      </View>
    </View>
  );
}
