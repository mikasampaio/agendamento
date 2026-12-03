import { View } from 'react-native';
import { color, radius, spacing } from '../../theme';
import { Skeleton } from '../ui';
import {
  AVATAR_SIZE,
  PROFESSIONAL_PHOTO_HEIGHT,
  ROUND_MD,
  ROUND_SM,
  ROW_PHOTO_SIZE,
  styles,
  TILE_PHOTO_HEIGHT,
} from './shared';

/** Placeholder sobre o fundo verde do destaque (Avatar Flor some; blocos claros). */
const onGreen = { backgroundColor: color.bg.surface };

/** Esqueleto do Card Serviço List (ServiceTile). */
export function ServiceTileSkeleton() {
  return (
    <View style={styles.tile}>
      <View style={styles.tileContent}>
        <Skeleton height={TILE_PHOTO_HEIGHT} round={radius.lg} />
        <View style={styles.tileInfo}>
          <Skeleton height={14} width="75%" />
          <Skeleton height={11} width="40%" />
          <View style={styles.tileFooter}>
            <Skeleton height={20} width="55%" />
            <Skeleton height={ROUND_MD} width={ROUND_MD} round={radius.full} />
          </View>
        </View>
      </View>
    </View>
  );
}

/** Esqueleto do Card Profissional (ProfessionalCard). */
export function ProfessionalCardSkeleton() {
  return (
    <View style={styles.professional}>
      <View style={styles.professionalContent}>
        <Skeleton height={PROFESSIONAL_PHOTO_HEIGHT} round={radius.lg} />
        <View style={styles.professionalInfo}>
          <View style={{ gap: spacing.xs }}>
            <Skeleton height={16} width="60%" />
            <Skeleton height={11} width="85%" />
          </View>
          <View style={styles.professionalFooter}>
            <Skeleton height={16} width="40%" />
            <Skeleton height={ROUND_SM} width={ROUND_SM} round={radius.full} />
          </View>
        </View>
      </View>
    </View>
  );
}

/** Esqueleto do Card Reserva (AppointmentCard). */
export function AppointmentCardSkeleton() {
  return (
    <View style={[styles.appointment, { gap: spacing.xl }]}>
      <View style={styles.between}>
        <Skeleton height={14} width="45%" />
      </View>
      <View style={styles.appointmentBody}>
        <Skeleton height={AVATAR_SIZE} width={AVATAR_SIZE} round={radius.full} />
        <View style={styles.appointmentText}>
          <Skeleton height={16} width="70%" />
          <Skeleton height={12} width="90%" />
        </View>
        <Skeleton height={18} width={56} />
      </View>
      <View style={styles.actions}>
        <Skeleton height={44} round={radius.full} style={styles.flex} />
        <Skeleton height={44} width={96} round={radius.full} />
      </View>
    </View>
  );
}

/** Esqueleto do destaque da próxima reserva (NextAppointmentCard). */
export function NextAppointmentCardSkeleton() {
  return (
    <View style={styles.next}>
      <Skeleton height={14} width="35%" style={onGreen} />
      <View style={styles.appointmentBody}>
        <View style={styles.nextText}>
          <Skeleton height={40} width="55%" style={onGreen} />
          <Skeleton height={12} width="90%" style={onGreen} />
        </View>
        <Skeleton height={AVATAR_SIZE} width={AVATAR_SIZE} round={radius.full} style={onGreen} />
      </View>
      <View style={styles.actions}>
        <Skeleton height={44} round={radius.full} style={[styles.flex, onGreen]} />
        <Skeleton height={44} width={96} round={radius.full} style={onGreen} />
      </View>
    </View>
  );
}

/** Esqueleto do Card Serviço lateral (ServiceRow), usado nos detalhes. */
export function ServiceRowSkeleton() {
  return (
    <View style={styles.row}>
      <Skeleton height={ROW_PHOTO_SIZE} width={ROW_PHOTO_SIZE} round={radius.lg} />
      <View style={styles.rowInfo}>
        <Skeleton height={16} width="70%" />
        <View style={styles.rowFooter}>
          <Skeleton height={14} width="45%" />
          <Skeleton height={ROUND_SM} width={ROUND_SM} round={radius.full} />
        </View>
      </View>
    </View>
  );
}

/** Esqueleto da unidade da rede (UnitRow). */
export function UnitRowSkeleton() {
  return (
    <View style={[styles.row, styles.unitRow]}>
      <View style={styles.rowInfo}>
        <Skeleton height={16} width="55%" />
        <Skeleton height={12} width="80%" />
      </View>
    </View>
  );
}
