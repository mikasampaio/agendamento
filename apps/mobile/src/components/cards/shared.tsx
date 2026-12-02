import type { LucideIcon } from 'lucide-react-native';
import { Image, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { borderWidth, color, fontFamily, radius, shadow, spacing, typography } from '../../theme';

/** Medidas fixas dos cards no Figma (fora da escala de espaçamento). */
export const TILE_PHOTO_HEIGHT = 130;
export const PROFESSIONAL_PHOTO_HEIGHT = 130;
export const ROW_PHOTO_SIZE = 84;
export const AVATAR_SIZE = 40;
export const ICON_XS = 12;
export const ICON_SM = 14;
export const ICON_MD = 18;
export const ROUND_SM = 26;
export const ROUND_MD = 36;
/** Avatar Flor (31:100): caixa de 72 com a flor de 67,77 centrada. */
export const FLOWER_BOX = 72;
export const FLOWER_SIZE = 67.7725;

/** Foto do card: `imageUrl` opcional, com fundo bg/muted enquanto não houver imagem. */
export function Photo({ imageUrl, style }: { imageUrl?: string; style: StyleProp<ViewStyle> }) {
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
export function RoundIcon({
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

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

export const styles = StyleSheet.create({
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
    paddingTop: spacing.xs + spacing['2xs'],
    paddingHorizontal: spacing.xs + spacing['2xs'],
    paddingBottom: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: color.bg.surface,
    ...shadow.sm,
  },
  tileContent: { gap: spacing.md },
  tilePhoto: { height: TILE_PHOTO_HEIGHT },
  tileInfo: { gap: spacing.xs, paddingHorizontal: spacing.xs },
  tileFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  // Preço encolhe e quebra no espaço (original acima, promocional abaixo) sem estourar o card.
  tilePrice: { flexShrink: 1 },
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
    width: '100%',
    paddingTop: spacing.xs + spacing['2xs'],
    paddingHorizontal: spacing.xs + spacing['2xs'],
    paddingBottom: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: color.bg.surface,
    ...shadow.sm,
  },
  professionalContent: { gap: spacing.md },
  professionalPhoto: { height: PROFESSIONAL_PHOTO_HEIGHT },
  professionalInfo: { gap: spacing.sm, paddingHorizontal: spacing.sm },
  professionalFooter: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  saveProfessional: {
    position: 'absolute',
    top: spacing.md + spacing['2xs'],
    right: spacing.md + spacing['2xs'],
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
