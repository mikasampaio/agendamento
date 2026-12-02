import { type Href, router } from 'expo-router';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, spacing, typography } from '../../theme';
import { styles } from './styles';

/**
 * Moldura de Login e Criar conta (13:25, 13:70): conteúdo rolável com teclado e a linha de troca
 * entre as duas telas no rodapé.
 */
export function AuthLayout({
  children,
  footer,
  prompt,
  action,
  href,
}: {
  children: ReactNode;
  footer?: ReactNode;
  prompt?: string;
  action?: string;
  href?: Href;
}) {
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      style={styles.authScreen}
      // `padding` nas duas plataformas: com edge-to-edge (Android) o teclado cobre o conteúdo
      // sem isso, e os campos ficam atrás dele.
      behavior="padding"
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          styles.authContent,
          { paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing['2xl'] },
        ]}
      >
        {children}
        <View style={styles.authSpacer} />
        {footer}
        {prompt && action && href && (
          <View style={styles.authFooter}>
            <Text style={[typography.bodySm, { color: color.text.secondary }]}>{prompt}</Text>
            <Pressable
              accessibilityRole="link"
              hitSlop={spacing.sm}
              onPress={() => router.replace(href)}
            >
              <Text style={[typography.labelMd, { color: color.text.brand }]}>{action}</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
