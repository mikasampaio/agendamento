import { Eye, EyeOff, Lock } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, TextInput, type TextInputProps, View } from 'react-native';
import { color, spacing } from '../../theme';
import { styles } from './styles';

const ICON_LG = 20;

/** Input Senha (11:105): cadeado e alternância de visibilidade. */
export function PasswordField({
  label = 'Senha',
  hint,
  error,
  ...props
}: Omit<TextInputProps, 'secureTextEntry'> & { label?: string; hint?: string; error?: string }) {
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputBox, styles.inputRow, error ? styles.inputError : null]}>
        <Lock size={ICON_LG} color={color.text.muted} />
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={hint}
          style={[styles.input, styles.inputFlex]}
          placeholderTextColor={color.text.muted}
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry={!visible}
          {...props}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Ocultar senha' : 'Mostrar senha'}
          hitSlop={spacing.sm}
          onPress={() => setVisible((value) => !value)}
        >
          {visible ? (
            <EyeOff size={ICON_LG} color={color.text.secondary} />
          ) : (
            <Eye size={ICON_LG} color={color.text.secondary} />
          )}
        </Pressable>
      </View>
      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}
