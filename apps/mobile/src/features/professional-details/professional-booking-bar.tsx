import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/ui';
import { firstName } from '../../lib/text';
import { color, layout, radius, shadow, spacing } from '../../theme';

/** Barra fixa do perfil: agenda o serviço selecionado com o profissional. */
export function ProfessionalBookingBar({
  name,
  canBook,
  onBook,
}: {
  name: string;
  canBook: boolean;
  onBook: () => void;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom + spacing.lg }]}>
      <Button title={`Agendar com ${firstName(name)}`} disabled={!canBook} onPress={onBook} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: spacing.lg,
    paddingHorizontal: layout.screenMargin,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: color.bg.surface,
    ...shadow.lg,
  },
});
