import { StyleSheet, Text, View } from 'react-native';
import { LONG_WEEKDAYS } from '../../lib/dates';
import type { ProfessionalSchedule as Schedule } from '../../services/catalog';
import { borderWidth, color, spacing, typography } from '../../theme';

/**
 * Horário de funcionamento por dia (nome por extenso): horas à direita, um intervalo por linha
 * (manhã e tarde separadas quando há pausa) e "Fechado" nos dias sem expediente.
 */
export function ProfessionalSchedule({ weekly }: { weekly: Schedule['weekly'] }) {
  return (
    <View style={styles.schedule}>
      {weekly.map((day, index) => (
        <View key={day.weekday} style={[styles.row, index < weekly.length - 1 && styles.divider]}>
          <Text style={[typography.labelMd, styles.day]}>{LONG_WEEKDAYS[day.weekday]}</Text>

          <View style={styles.hours}>
            {day.intervals.length ? (
              day.intervals.map((interval) => (
                <Text key={interval.start} style={[typography.labelMd, styles.open]}>
                  {interval.start} – {interval.end}
                </Text>
              ))
            ) : (
              <Text style={[typography.labelMd, styles.closed]}>Fechado</Text>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  schedule: { gap: spacing.sm },
  heading: { color: color.text.primary },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  divider: { borderBottomWidth: borderWidth.hairline, borderBottomColor: color.border.default },
  day: { color: color.text.primary },
  hours: { alignItems: 'flex-end', gap: spacing['2xs'] },
  open: { color: color.text.secondary },
  closed: { color: color.text.brand },
});
