import { Stack } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Confirmado from '../../../assets/shapes/confirmado.svg';
import { color, spacing, typography } from '../../theme';
import { Button } from './button';
import { styles } from './styles';

/** Selo e distância do topo da tela de sucesso (39:524). */
const SEAL_SIZE = 140;
const SUCCESS_TOP = 120;

/** Tela de sucesso com o selo flor+check (39:524): usada após recuperar/redefinir senha. */
export function SuccessView({
  title,
  message,
  actionTitle,
  onAction,
}: {
  title: string;
  message: string;
  actionTitle: string;
  onAction: () => void;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.authScreen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        contentContainerStyle={[
          styles.successContent,
          { paddingTop: insets.top + SUCCESS_TOP, paddingBottom: insets.bottom + spacing['2xl'] },
        ]}
      >
        <Confirmado width={SEAL_SIZE} height={SEAL_SIZE} />
        <View style={styles.successHeading}>
          <Text
            accessibilityRole="header"
            style={[typography.displaySm, { color: color.text.primary }]}
          >
            {title}
          </Text>
          <Text style={[typography.bodyMd, styles.successMessage]}>{message}</Text>
        </View>
        <View style={styles.authSpacer} />
        <Button title={actionTitle} onPress={onAction} style={styles.successAction} />
      </ScrollView>
    </View>
  );
}
