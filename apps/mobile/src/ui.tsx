import type { ReactNode } from 'react';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';
export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.screen}
      >
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text>{label}</Text>
      <TextInput accessibilityLabel={label} style={styles.input} autoCapitalize="none" {...props} />
    </View>
  );
}
export function Button({
  title,
  onPress,
  disabled,
  selected,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  selected?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.button, disabled && { backgroundColor: '#52615a' }]}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </Pressable>
  );
}
export function Loading() {
  return (
    <View style={styles.screen}>
      <ActivityIndicator accessibilityLabel="Carregando" />
      <Text>Verificando sessão…</Text>
    </View>
  );
}
export function Message({ text }: { text: string }) {
  return (
    <Text accessibilityLiveRegion="polite" style={styles.message}>
      {text}
    </Text>
  );
}
export function useTask() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function run(action: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível concluir.');
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return { busy, message, setMessage, run };
}
const styles = StyleSheet.create({
  screen: {
    flexGrow: 1,
    padding: 24,
    gap: 18,
    justifyContent: 'center',
    backgroundColor: '#f5f5f3',
  },
  title: { fontSize: 28, fontWeight: '600', color: '#18211f' },
  field: { gap: 8 },
  input: {
    borderWidth: 1,
    borderColor: '#67746f',
    borderRadius: 6,
    padding: 12,
    minHeight: 48,
    fontSize: 16,
    color: '#18211f',
    backgroundColor: 'white',
  },
  button: { backgroundColor: '#174c3d', padding: 14, borderRadius: 6, minHeight: 48 },
  buttonText: { color: 'white', textAlign: 'center', fontSize: 16 },
  message: { color: '#18211f', fontSize: 16 },
});
