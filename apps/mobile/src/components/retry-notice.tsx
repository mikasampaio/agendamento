import { StyleSheet, View } from 'react-native';
import { spacing } from '../theme';
import { Button, Message } from './ui';

/** Mensagem de erro com ação de nova tentativa, usada nas falhas de carregamento. */
export function RetryNotice({
  message,
  disabled,
  onRetry,
}: {
  message: string;
  disabled?: boolean;
  onRetry: () => void;
}) {
  return (
    <View style={styles.notice}>
      <Message text={message} />
      <Button
        title="Tentar novamente"
        variant="outline"
        size="md"
        disabled={disabled}
        onPress={onRetry}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { gap: spacing.sm },
});
