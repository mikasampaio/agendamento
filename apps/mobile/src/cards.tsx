import { Calendar, Check, Clock, Eye, type LucideIcon, MapPin, Plus } from 'lucide-react-native';
import type { ReactNode } from 'react';
import {
  Image,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import AvatarFlor from '../assets/shapes/avatar-flor.svg';
import type { Appointment } from './appointments';
import { money } from './catalog';
import { shortDate } from './dates';
import { Price } from './price';
import { borderWidth, color, fontFamily, radius, shadow, spacing, typography } from './theme';
import { Button, SaveButton, StatusBadge } from './ui';

/** Medidas fixas dos cards no Figma (fora da escala de espaçamento). */
const TILE_PHOTO_HEIGHT = 130;
const PROFESSIONAL_PHOTO_HEIGHT = 180;
const ROW_PHOTO_SIZE = 84;
const AVATAR_SIZE = 40;
const ICON_XS = 12;
const ICON_SM = 14;
const ICON_MD = 18;
const ROUND_SM = 26;
const ROUND_MD = 36;
/** Avatar Flor (31:100): caixa de 72 com a flor de 67,77 centrada. */
const FLOWER_BOX = 72;
const FLOWER_SIZE = 67.7725;

/** Foto do card: `imageUrl` opcional, com fundo bg/muted enquanto não houver imagem. */
function Photo({ imageUrl, style }: { imageUrl?: string; style: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.photo, style]}>
      {imageUrl && (
        <Image
          source={{ uri: imageUrl }}
          style={StyleSheet.absoluteFill}
          accessibilityIgnoresInvertColors
        />
      )}
    </View>
  );
}

/** Botão redondo laranja com ícone (o "+" dos cards). */
function RoundIcon({
  icon: Icon,
  size,
  iconSize,
}: {
  icon: LucideIcon;
  size: number;
  iconSize: number;
}) {
  return (
    <View style={[styles.round, { width: size, height: size }]}>
      <Icon size={iconSize} color={color.text.onBrand} />
    </View>
  );
}

/** Card Serviço List (19:337): grade da Home. */
export function ServiceTile({
  name,
  durationMinutes,
  listPriceCents,
  priceCents,
  imageUrl,
  onPress,
  style,
}: {
  name: string;
  durationMinutes: number;
  listPriceCents: number;
  priceCents: number;
  imageUrl?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.tile, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${durationMinutes} minutos`}
        accessibilityHint="Abre os detalhes do serviço"
        onPress={onPress}
        style={styles.tileContent}
      >
        <Photo imageUrl={imageUrl} style={styles.tilePhoto} />
        <View style={styles.tileInfo}>
          <Text style={[typography.bodySm, styles.primary]} numberOfLines={1}>
            {name}
          </Text>
          <Text style={[typography.bodyXs, styles.muted]}>{durationMinutes} min</Text>
          <View style={styles.tileFooter}>
            <Price
              listPriceCents={listPriceCents}
              priceCents={priceCents}
              style={[typography.h4, styles.primary]}
            />
            <RoundIcon icon={Plus} size={ROUND_MD} iconSize={ICON_MD} />
          </View>
        </View>
      </Pressable>
      <View style={styles.saveTile}>
        <SaveButton />
      </View>
    </View>
  );
}

/** Card Serviço lateral (9:30): listas nos detalhes. `selected` aplica borda laranja e check. */
export function ServiceRow({
  name,
  durationMinutes,
  listPriceCents,
  priceCents,
  imageUrl,
  selected,
  onPress,
  accessibilityHint,
}: {
  name: string;
  durationMinutes: number;
  listPriceCents: number;
  priceCents: number;
  imageUrl?: string;
  selected?: boolean;
  onPress: () => void;
  accessibilityHint?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${durationMinutes} minutos`}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[styles.row, selected && styles.rowSelected]}
    >
      <Photo imageUrl={imageUrl} style={styles.rowPhoto} />
      <View style={styles.rowInfo}>
        <Text style={[typography.labelLg, styles.primary]} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.rowFooter}>
          <View style={styles.rowMeta}>
            <Price
              listPriceCents={listPriceCents}
              priceCents={priceCents}
              style={[typography.labelMd, styles.brand]}
            />
            <View style={styles.inline}>
              <Clock size={ICON_XS} color={color.text.muted} />
              <Text style={[typography.bodyXs, styles.primary]}>{durationMinutes} min</Text>
            </View>
          </View>
          <RoundIcon icon={selected ? Check : Plus} size={ROUND_SM} iconSize={ICON_SM} />
        </View>
      </View>
    </Pressable>
  );
}

/** Unidade da rede na escolha de unidade: nome, endereço e marcação da escolhida. */
export function UnitRow({
  name,
  address,
  selected,
  onPress,
}: {
  name: string;
  address: string;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${address}`}
      accessibilityState={{ selected: !!selected }}
      onPress={onPress}
      style={[styles.row, styles.unitRow, selected && styles.rowSelected]}
    >
      <View style={styles.rowInfo}>
        <Text style={[typography.labelLg, styles.primary]} numberOfLines={1}>
          {name}
        </Text>
        <View style={styles.inline}>
          <MapPin size={ICON_XS} color={color.text.muted} />
          <Text style={[typography.bodyXs, styles.secondary, styles.flex]} numberOfLines={2}>
            {address}
          </Text>
        </View>
      </View>
      {selected && <RoundIcon icon={Check} size={ROUND_SM} iconSize={ICON_SM} />}
    </Pressable>
  );
}

/** Card Profissional Grid (59:127): foto dominante, nome, bio em uma linha e preço inicial. */
export function ProfessionalCard({
  name,
  bio,
  fromPriceCents,
  imageUrl,
  onPress,
  onBook,
  style,
}: {
  name: string;
  bio: string;
  fromPriceCents?: number;
  imageUrl?: string;
  onPress: () => void;
  onBook: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[styles.professional, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={name}
        accessibilityHint="Abre o perfil do profissional"
        onPress={onPress}
        style={styles.professionalContent}
      >
        <Photo imageUrl={imageUrl} style={styles.professionalPhoto} />
        <View style={styles.professionalInfo}>
          <Text style={[typography.labelLg, styles.primary]} numberOfLines={1}>
            {name}
          </Text>
          {!!bio && (
            <Text style={[typography.bodyXs, styles.primary]} numberOfLines={1}>
              {bio}
            </Text>
          )}
          <View style={styles.professionalFooter}>
            {fromPriceCents !== undefined && (
              <View style={styles.inline}>
                <Text style={[typography.bodyXs, styles.primary]}>a partir de</Text>
                <Text style={[typography.labelMd, styles.brand]}>{money(fromPriceCents)}</Text>
              </View>
            )}
          </View>
        </View>
      </Pressable>
      <View style={styles.saveProfessional}>
        <SaveButton size="sm" />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Agendar com ${name}`}
        hitSlop={spacing.sm}
        onPress={onBook}
        style={styles.bookProfessional}
      >
        <RoundIcon icon={Plus} size={ROUND_SM} iconSize={ICON_SM} />
      </Pressable>
    </View>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

/** Card Reserva (39:135): Próxima com detalhes/cancelar; Histórico com status e agendar novamente. */
export function AppointmentCard({
  appointment,
  variant,
  onDetails,
  onCancel,
  onBookAgain,
}: {
  appointment: Appointment;
  variant: 'upcoming' | 'history';
  onDetails?: () => void;
  /** Ausente quando a reserva já não pode ser cancelada pelo cliente. */
  onCancel?: () => void;
  onBookAgain?: () => void;
}) {
  const history = variant === 'history';
  const when = `${shortDate(appointment.localDate)} · ${appointment.localTime}`;

  let actions: ReactNode = null;

  if (history && onBookAgain)
    actions = <Button title="Agendar novamente" size="md" onPress={onBookAgain} />;
  else if (!history && onDetails)
    actions = (
      <View style={styles.actions}>
        <Button title="Ver detalhes" size="md" onPress={onDetails} style={styles.flex} />
        {onCancel && (
          <Button title="Cancelar" size="md" variant="destructiveGhost" onPress={onCancel} />
        )}
      </View>
    );

  return (
    <View style={[styles.appointment, { gap: history ? spacing.md : spacing.lg }]}>
      <View style={styles.between}>
        {history && <StatusBadge status={appointment.status} />}
        <Text style={[typography.labelMd, styles.primary]}>{when}</Text>
      </View>
      <View style={styles.appointmentBody}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(appointment.professional.name)}</Text>
        </View>
        <View style={styles.appointmentText}>
          <Text style={[typography.h4, styles.primary]} numberOfLines={1}>
            {appointment.service.name}
          </Text>
          <Text style={[typography.bodySm, styles.secondary]} numberOfLines={1}>
            com {appointment.professional.name} · {appointment.unit.name}
          </Text>
        </View>
        <Text style={[typography.displayPrice, styles.primary]}>
          {money(appointment.service.priceCents)}
        </Text>
      </View>
      {actions}
    </View>
  );
}

/** Destaque da próxima reserva (41:551): fundo verde, horário grande e Avatar Flor. */
export function NextAppointmentCard({
  appointment,
  onDetails,
  onReschedule,
}: {
  appointment: Appointment;
  onDetails: () => void;
  onReschedule: () => void;
}) {
  return (
    <View style={styles.next}>
      <Text style={[typography.labelMd, styles.accent]}>{shortDate(appointment.localDate)}</Text>
      <View style={styles.appointmentBody}>
        <View style={styles.nextText}>
          <Text style={[typography.displayTime, styles.accent]}>{appointment.localTime}</Text>
          <Text style={[typography.bodySm, styles.inverse]} numberOfLines={2}>
            {appointment.service.name} · com {appointment.professional.name} ·{' '}
            {appointment.unit.name}
          </Text>
        </View>
        <View style={styles.flower}>
          <AvatarFlor width={FLOWER_SIZE} height={FLOWER_SIZE} style={styles.flowerShape} />
          <Text style={styles.flowerText}>{initials(appointment.professional.name)}</Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Button
          title="Ver detalhes"
          size="md"
          variant="highlight"
          icon={Eye}
          onPress={onDetails}
          style={styles.flex}
        />
        <Button
          title="Reagendar"
          size="md"
          variant="inverseGhost"
          icon={Calendar}
          onPress={onReschedule}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  muted: { color: color.text.muted },
  brand: { color: color.text.brand },
  accent: { color: color.text.accent },
  inverse: { color: color.text.inverse },
  flex: { flex: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  photo: { overflow: 'hidden', borderRadius: radius.lg, backgroundColor: color.bg.muted },
  round: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: color.action.primary,
  },
  tile: {
    padding: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: color.bg.surface,
    ...shadow.sm,
  },
  tileContent: { gap: spacing.md },
  tilePhoto: { height: TILE_PHOTO_HEIGHT },
  tileInfo: { gap: spacing.xs },
  tileFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  saveTile: { position: 'absolute', top: spacing.lg, right: spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: color.bg.surface,
    ...shadow.sm,
  },
  rowSelected: { borderWidth: borderWidth.thick, borderColor: color.border.brand },
  rowPhoto: { width: ROW_PHOTO_SIZE, height: ROW_PHOTO_SIZE },
  unitRow: { paddingVertical: spacing.lg, paddingLeft: spacing.lg, paddingRight: spacing.lg },
  rowInfo: { flex: 1, gap: spacing.xs },
  rowFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs + spacing['2xs'],
  },
  rowMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.md + spacing['2xs'] },
  professional: {
    paddingTop: spacing.xs + spacing['2xs'],
    paddingHorizontal: spacing.xs + spacing['2xs'],
    paddingBottom: spacing.sm,
    borderRadius: radius.xl,
    backgroundColor: color.bg.surface,
    ...shadow.sm,
  },
  professionalContent: { gap: spacing.sm + spacing['2xs'] },
  professionalPhoto: { height: PROFESSIONAL_PHOTO_HEIGHT },
  professionalInfo: { gap: spacing.xs, paddingHorizontal: spacing.xs },
  professionalFooter: {
    minHeight: ROUND_SM,
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.xs + spacing['2xs'],
  },
  saveProfessional: {
    position: 'absolute',
    top: spacing.md + spacing['2xs'],
    right: spacing.md + spacing['2xs'],
  },
  bookProfessional: {
    position: 'absolute',
    bottom: spacing.sm,
    right: spacing.sm + spacing['2xs'],
  },
  appointment: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: color.bg.surface,
    ...shadow.sm,
  },
  appointmentBody: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  appointmentText: { flex: 1, gap: spacing['2xs'] },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: color.bg.brandSoft,
  },
  avatarText: { ...typography.labelMd, fontFamily: fontFamily.bold, color: color.text.brand },
  actions: { flexDirection: 'row', gap: spacing.sm + spacing['2xs'] },
  next: {
    gap: spacing.lg,
    padding: spacing.lg + spacing.xs,
    borderRadius: radius.xl,
    backgroundColor: color.bg.inverse,
  },
  nextText: { flex: 1, gap: spacing.xs },
  flower: {
    width: FLOWER_BOX,
    height: FLOWER_BOX,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flowerShape: {
    position: 'absolute',
    top: (FLOWER_BOX - FLOWER_SIZE) / 2,
    left: (FLOWER_BOX - FLOWER_SIZE) / 2,
  },
  flowerText: { ...typography.h4, fontFamily: fontFamily.bold, color: color.text.primary },
});
