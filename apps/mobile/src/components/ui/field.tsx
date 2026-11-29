import { Text, TextInput, type TextInputProps, View } from 'react-native';
import { color } from '../../theme';
import { styles } from './styles';

/** Input (8:27): rótulo Label/SM e campo pill; `hint` é a ajuda abaixo do campo. */
export function Field({
  label,
  hint,
  error,
  ...props
}: TextInputProps & { label: string; hint?: string; error?: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint}
        style={[styles.input, styles.inputBox, error ? styles.inputError : null]}
        placeholderTextColor={color.text.muted}
        autoCapitalize="none"
        {...props}
      />
      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}
