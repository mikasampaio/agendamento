import { ActivityIndicator, Text, View } from 'react-native';
import { styles } from './styles';

export function Loading() {
  return (
    <View style={styles.screen}>
      <ActivityIndicator accessibilityLabel="Carregando" />
      <Text style={styles.message}>Verificando sessão…</Text>
    </View>
  );
}
