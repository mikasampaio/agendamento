import { type Href, Link } from 'expo-router';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { typography } from '../../theme';
import { styles } from './styles';

/** Seção de tela: título, ação "ver todos" opcional e conteúdo (grade, lista ou estado vazio). */
export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: { href: Href; label: string };
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      {action ? (
        <View style={styles.sectionHeader}>
          <Text accessibilityRole="header" style={[typography.displayXs, styles.sectionTitle]}>
            {title}
          </Text>
          <Link href={action.href} style={[typography.labelMd, styles.sectionLink]}>
            {action.label}
          </Link>
        </View>
      ) : (
        <Text accessibilityRole="header" style={[typography.displayXs, styles.sectionTitle]}>
          {title}
        </Text>
      )}

      {children}
    </View>
  );
}
