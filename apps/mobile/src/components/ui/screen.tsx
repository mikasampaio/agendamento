import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, Text } from 'react-native';
import { styles } from './styles';

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    // `padding` nas duas plataformas: com edge-to-edge o Android não encolhe a janela e o
    // teclado cobriria os campos.
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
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
