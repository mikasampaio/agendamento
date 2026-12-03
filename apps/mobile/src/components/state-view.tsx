import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, radius, spacing, typography } from '../theme';

/** Estado ilustrado de vazio ou erro: ícone em círculo, título, texto e ações em largura total. */
export function StateView({
  icon: Icon,
  title,
  message,
  children,
}: {
  icon: LucideIcon;
  title: string;
  message: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.container}>
      <View style={styles.icon}>
        <Icon size={28} color={color.text.brand} />
      </View>

      <View style={styles.text}>
        <Text accessibilityRole="header" style={[typography.h3, styles.title]}>
          {title}
        </Text>
        <Text style={[typography.bodyMd, styles.message]}>{message}</Text>
      </View>

      {children && <View style={styles.actions}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xl,
    padding: spacing.xl,
    backgroundColor: color.bg.default,
  },
  icon: {
    width: 64,
    height: 64,
    borderRadius: radius.full,
    backgroundColor: color.bg.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { alignItems: 'center', gap: spacing.xs },
  title: { color: color.text.primary, textAlign: 'center' },
  message: { color: color.text.secondary, textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: spacing.sm },
});
