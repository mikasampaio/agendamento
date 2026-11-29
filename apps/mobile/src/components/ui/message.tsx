import { Text } from 'react-native';
import { styles } from './styles';

export function Message({ text }: { text: string }) {
  return (
    <Text accessibilityLiveRegion="polite" style={styles.message}>
      {text}
    </Text>
  );
}
