import { type Href, router, usePathname } from 'expo-router';
import { Calendar, Clock, House, type LucideIcon, User } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, spacing } from '../../theme';
import { styles } from './styles';

const ICON_NAV = 24;

const navTabs: { key: string; label: string; icon: LucideIcon; href?: Href }[] = [
  { key: 'home', label: 'Início', icon: House, href: '/' },
  // shortcut: Agendar ainda sem destino definido; fica desabilitada até o fluxo ser decidido.
  { key: 'book', label: 'Agendar', icon: Calendar },
  { key: 'appointments', label: 'Reservas', icon: Clock, href: '/appointments' },
  { key: 'profile', label: 'Perfil', icon: User, href: '/profile' },
];

/**
 * Bottom Nav (11:224): pílula flutuante a 24 do rodapé (além da safe area). Usada como `tabBar`
 * do navegador de abas do Expo Router; a aba ativa vem da rota atual (`usePathname`).
 */
export function FloatingTabBar() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  return (
    <View accessibilityRole="tablist" style={[styles.nav, { bottom: insets.bottom + spacing.xl }]}>
      {navTabs.map(({ key, label, icon: Icon, href }) => {
        const selected = href === pathname;

        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected, disabled: !href }}
            disabled={!href}
            onPress={() => href && !selected && router.navigate(href)}
            style={[styles.tab, selected && styles.tabActive]}
          >
            <Icon size={ICON_NAV} color={selected ? color.text.onBrand : color.text.secondary} />
          </Pressable>
        );
      })}
    </View>
  );
}
