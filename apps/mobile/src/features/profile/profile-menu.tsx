import { CalendarCheck, LogOut, MapPin, UserRound } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { MenuRow } from '../../components/ui';
import { borderWidth, color, radius, shadow, spacing, typography } from '../../theme';

const AVATAR_SIZE = 72;

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

/** Perfil em menu de opções: cabeçalho com a conta e grupos de ações. */
export function ProfileMenu({
  name,
  email,
  busy,
  onEdit,
  onReservas,
  onUnit,
  onLogout,
}: {
  name: string;
  email: string | null;
  busy: boolean;
  onEdit: () => void;
  onReservas: () => void;
  onUnit: () => void;
  onLogout: () => void;
}) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <Text style={[typography.h3, styles.avatarText]}>{initials(name)}</Text>
        </View>
        <View style={styles.identity}>
          <Text style={[typography.h3, styles.name]} numberOfLines={1}>
            {name}
          </Text>
          {email && (
            <Text style={[typography.bodySm, styles.email]} numberOfLines={1}>
              {email}
            </Text>
          )}
        </View>
      </View>

      <View style={styles.card}>
        <MenuRow icon={UserRound} label="Dados pessoais" onPress={onEdit} disabled={busy} />
        <View style={styles.divider} />
        <MenuRow
          icon={CalendarCheck}
          label="Minhas reservas"
          onPress={onReservas}
          disabled={busy}
        />
        <View style={styles.divider} />
        <MenuRow icon={MapPin} label="Estabelecimento" onPress={onUnit} disabled={busy} />
      </View>

      <View style={styles.card}>
        <MenuRow icon={LogOut} label="Sair" destructive onPress={onLogout} disabled={busy} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl },
  header: { alignItems: 'center', gap: spacing.md },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: radius.full,
    backgroundColor: color.bg.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: color.text.brand },
  identity: { alignItems: 'center', gap: spacing['2xs'] },
  name: { color: color.text.primary },
  email: { color: color.text.secondary },
  card: {
    backgroundColor: color.bg.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...shadow.sm,
  },
  divider: { height: borderWidth.hairline, backgroundColor: color.border.default },
});
