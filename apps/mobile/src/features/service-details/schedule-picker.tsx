import type { UseQueryResult } from '@tanstack/react-query';
import { Fragment } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { RetryNotice } from '../../components/retry-notice';
import { Chip, DateChip, Message, Skeleton } from '../../components/ui';
import { shortDate } from '../../lib/dates';
import type { Availability } from '../../services/catalog';
import { color, layout, radius, spacing, typography } from '../../theme';

type Day = { date: string; weekday: string; day: string; month: string; disabled?: boolean };

/** Seção "Data e horário": dias roláveis e os horários livres do dia escolhido. */
export function SchedulePicker({
  days,
  date,
  startAt,
  slots,
  dateLabel,
  timeLabel,
  onChooseDate,
  onChooseTime,
  onRetry,
}: {
  days: Day[];
  date?: string;
  startAt: string | null;
  slots: UseQueryResult<Availability>;
  /** Com rótulos por seção ("Escolha a data"/"Escolha o horário"), substitui o título único. */
  dateLabel?: string;
  timeLabel?: string;
  onChooseDate: (date: string) => void;
  onChooseTime: (startAt: string) => void;
  onRetry: () => void;
}) {
  return (
    <View style={styles.section}>
      {dateLabel ? (
        <Text accessibilityRole="header" style={[typography.h4, styles.label]}>
          {dateLabel}
        </Text>
      ) : (
        <View style={styles.heading}>
          <Text accessibilityRole="header" style={[typography.h3, styles.primary]}>
            Data e horário
          </Text>
        </View>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bleed}
        contentContainerStyle={styles.dates}
      >
        {days.map((day, index) => (
          <Fragment key={day.date}>
            {(index === 0 || day.month !== days[index - 1].month) && (
              <View style={styles.month}>
                <Text style={[typography.labelSm, styles.monthText]}>{day.month}</Text>
              </View>
            )}
            <DateChip
              weekday={day.weekday}
              day={day.day}
              selected={day.date === date}
              disabled={day.disabled}
              accessibilityLabel={shortDate(day.date)}
              onPress={() => onChooseDate(day.date)}
            />
          </Fragment>
        ))}
      </ScrollView>

      {timeLabel && (
        <Text accessibilityRole="header" style={[typography.h4, styles.label]}>
          {timeLabel}
        </Text>
      )}

      {slots.isPending && (
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Carregando horários"
          style={styles.slotsLoading}
        >
          {[0, 1, 2, 3, 4].map((item) => (
            <Skeleton key={item} height={40} width={72} round={radius.full} />
          ))}
        </View>
      )}

      {slots.isError && (
        <RetryNotice message={slots.error.message} disabled={slots.isFetching} onRetry={onRetry} />
      )}

      {slots.data &&
        (slots.data.slots.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.times}
          >
            {slots.data.slots.map((item) => (
              <Chip
                key={item.startAt}
                variant="time"
                label={item.localTime}
                selected={item.startAt === startAt}
                onPress={() => onChooseTime(item.startAt)}
              />
            ))}
          </ScrollView>
        ) : (
          <Message text="Sem horários livres nesse dia. Escolha outra data." />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  heading: { gap: spacing['2xs'] },
  label: { color: color.text.primary },
  primary: { color: color.text.primary },
  bleed: { marginHorizontal: -layout.screenMargin },
  dates: { gap: spacing.lg, paddingHorizontal: layout.screenMargin, alignItems: 'center' },
  month: { justifyContent: 'center' },
  monthText: { color: color.text.muted, textTransform: 'uppercase' },
  times: { gap: spacing.sm + spacing['2xs'], paddingHorizontal: layout.screenMargin },
  slotsLoading: { flexDirection: 'row', gap: spacing.sm + spacing['2xs'] },
});
