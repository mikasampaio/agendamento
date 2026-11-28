import { useQuery } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Calendar, MapPin, Phone } from 'lucide-react-native';
import { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBooking } from '../../src/booking';
import {
  type Availability,
  type AvailabilityPolicy,
  availabilityRequest,
  type Professional,
  publicRequest,
  type Service,
  useCatalogQuery,
} from '../../src/catalog';
import { civilDays, endTime, shortDate } from '../../src/dates';
import { Price } from '../../src/price';
import { priceOn } from '../../src/promotions';
import { useSession } from '../../src/session';
import { color, layout, radius, shadow, spacing, typography } from '../../src/theme';
import { Button, Chip, DateChip, goBack, IconButton, Message } from '../../src/ui';
import { type Unit, UnitGate, unitPath } from '../../src/units';

/** Medidas fixas do Figma (38:463): foto, quanto o painel sobe sobre ela e os botões redondos. */
const HERO_HEIGHT = 305;
const PANEL_OVERLAP = 41;
const CONTACT_BUTTON_SIZE = 50;
const ICON_MD = 20;
const ICON_LG = 24;

export default function ServiceDetails() {
  return <UnitGate>{(unit) => <ServiceContent unit={unit} />}</UnitGate>;
}

function ServiceContent({ unit }: { unit: Unit }) {
  const { id, professionalId } = useLocalSearchParams<{ id: string; professionalId?: string }>();
  const insets = useSafeAreaInsets();
  const { status } = useSession();
  const [professionalChoice, setProfessionalChoice] = useState(professionalId ?? null);
  const [dateChoice, setDateChoice] = useState<string | null>(null);
  const [startAt, setStartAt] = useState<string | null>(null);
  const [barHeight, setBarHeight] = useState(0);

  const query = useCatalogQuery(unitPath(`service-${id}`, unit.id), async (signal) => {
    const [service, professionals, policy] = await Promise.all([
      publicRequest<Service>(`services/${id}`, signal),
      publicRequest<Professional[]>(`services/${id}/professionals`, signal),
      availabilityRequest<AvailabilityPolicy>(unitPath('policy', unit.id), signal),
    ]);

    return { service, professionals, policy };
  });

  const professionals = query.data?.professionals ?? [];
  // A escolha só vale enquanto o profissional continuar atendendo; com um só, já vem escolhido.
  const professional =
    professionals.find((item) => item.id === professionalChoice) ??
    (professionals.length === 1 ? professionals[0] : undefined);
  const date = dateChoice ?? query.data?.policy.today;

  const slots = useQuery({
    queryKey: ['slots', id, professional?.id, date],
    enabled: !!professional && !!date,
    staleTime: 0,
    queryFn: ({ signal }) =>
      availabilityRequest<Availability>(
        `slots?${new URLSearchParams({
          serviceId: id,
          professionalId: professional?.id ?? '',
          date: date ?? '',
        })}`,
        signal,
      ),
  });

  const slot = slots.data?.slots.find((item) => item.startAt === startAt);
  const pricing = slots.data?.pricing;
  const booking = useBooking({
    onSlotTaken: () => {
      setStartAt(null);
      void slots.refetch();
    },
  });

  const confirm = () => {
    if (!query.data || !professional || !slot || !slots.data || !pricing) return;

    void booking.confirm({
      serviceId: query.data.service.id,
      professionalId: professional.id,
      startAt: slot.startAt,
      expectedServiceName: query.data.service.name,
      expectedPriceCents: pricing.priceCents,
      expectedDurationMinutes: slots.data.durationMinutes,
    });
  };

  const choose = (change: () => void) => {
    change();
    setStartAt(null);
  };

  const service = query.data?.service;
  const days = query.data ? civilDays(query.data.policy.today, query.data.policy.maximumDate) : [];
  const priceCents = pricing?.priceCents ?? (service && date ? priceOn(service, date) : 0);
  const listPriceCents = pricing?.listPriceCents ?? service?.priceCents ?? 0;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView contentContainerStyle={{ paddingBottom: barHeight + spacing.xl }}>
        <View style={styles.hero} />
        <View style={styles.panel}>
          {query.isPending && <ActivityIndicator accessibilityLabel="Carregando serviço" />}

          {query.isError && (
            <View style={styles.notice}>
              <Message text={query.error.message} />
              <Button
                title="Tentar novamente"
                variant="outline"
                size="md"
                disabled={query.isFetching}
                onPress={() => void query.refetch()}
              />
            </View>
          )}

          {service && query.data && (
            <>
              <View style={styles.title}>
                <Text accessibilityRole="header" style={[typography.h2, styles.primary]}>
                  {service.name}
                </Text>
                {!!service.description && (
                  <Text style={[typography.bodySm, styles.secondary]}>{service.description}</Text>
                )}
                <View style={styles.between}>
                  <Price
                    listPriceCents={listPriceCents}
                    priceCents={priceCents}
                    style={[typography.displaySm, styles.brand]}
                  />
                  <View style={styles.contacts}>
                    <ContactButton
                      icon={Phone}
                      label={`Ligar para ${unit.name}`}
                      onPress={() => void Linking.openURL(`tel:${unit.phone.replace(/\D/g, '')}`)}
                    />
                    <ContactButton
                      icon={MapPin}
                      label={`Ver ${unit.address} no mapa`}
                      onPress={() =>
                        void Linking.openURL(
                          `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(unit.address)}`,
                        )
                      }
                    />
                  </View>
                </View>
              </View>

              <View style={styles.section}>
                <Text accessibilityRole="header" style={[typography.h3, styles.primary]}>
                  Profissional
                </Text>
                {professionals.length ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.bleed}
                    contentContainerStyle={styles.row}
                  >
                    {professionals.map((item) => (
                      <Chip
                        key={item.id}
                        label={item.name}
                        selected={item.id === professional?.id}
                        onPress={() => choose(() => setProfessionalChoice(item.id))}
                      />
                    ))}
                  </ScrollView>
                ) : (
                  <Message text="Nenhum profissional atende este serviço no momento." />
                )}
              </View>

              {professional && (
                <View style={styles.section}>
                  <Text accessibilityRole="header" style={[typography.h3, styles.primary]}>
                    Data e horário
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.bleed}
                    contentContainerStyle={styles.dates}
                  >
                    {days.map((day) => (
                      <DateChip
                        key={day.date}
                        weekday={day.weekday}
                        day={day.day}
                        selected={day.date === date}
                        accessibilityLabel={shortDate(day.date)}
                        onPress={() => choose(() => setDateChoice(day.date))}
                      />
                    ))}
                  </ScrollView>

                  {slots.isPending && (
                    <ActivityIndicator accessibilityLabel="Carregando horários" />
                  )}

                  {slots.isError && (
                    <View style={styles.notice}>
                      <Message text={slots.error.message} />
                      <Button
                        title="Tentar novamente"
                        variant="outline"
                        size="md"
                        disabled={slots.isFetching}
                        onPress={() => void slots.refetch()}
                      />
                    </View>
                  )}

                  {slots.data &&
                    (slots.data.slots.length ? (
                      <View style={styles.times}>
                        {slots.data.slots.map((item) => (
                          <Chip
                            key={item.startAt}
                            variant="time"
                            label={item.localTime}
                            selected={item.startAt === startAt}
                            onPress={() => setStartAt(item.startAt)}
                          />
                        ))}
                      </View>
                    ) : (
                      <Message text="Sem horários livres nesse dia. Escolha outra data." />
                    ))}
                </View>
              )}
            </>
          )}
        </View>
      </ScrollView>

      <View style={[styles.back, { top: insets.top + spacing.sm }]}>
        <IconButton label="Voltar" onPress={goBack} />
      </View>

      {service && (
        <View
          onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)}
          style={[styles.bar, { paddingBottom: insets.bottom + spacing.xl }]}
        >
          {!!booking.message && <Message text={booking.message} />}
          <View style={styles.summary}>
            <View style={styles.summaryDate}>
              <Calendar size={ICON_LG} color={color.text.brand} />
              <Text style={[typography.labelMd, slot ? styles.primary : styles.muted]}>
                {slot && slots.data && date
                  ? `${shortDate(date)} · ${slot.localTime} – ${endTime(slot.localTime, slots.data.durationMinutes)}`
                  : 'Escolha data e horário'}
              </Text>
            </View>
            <Price
              listPriceCents={priceCents}
              priceCents={priceCents}
              style={[typography.displayXs, styles.brand]}
            />
          </View>
          {status !== 'authenticated' ? (
            <Button
              title="Entrar para agendar"
              variant="secondary"
              onPress={() => router.push('/login')}
            />
          ) : booking.uncertain ? (
            <Button
              title={booking.busy ? 'Recuperando…' : 'Recuperar tentativa sem duplicar'}
              variant="secondary"
              disabled={booking.busy}
              onPress={() => void booking.recover()}
            />
          ) : (
            <Button
              title={booking.busy ? 'Confirmando…' : 'Confirmar agendamento'}
              variant="secondary"
              disabled={!slot || !pricing || booking.busy}
              onPress={confirm}
            />
          )}
        </View>
      )}
    </View>
  );
}

/** Botão redondo branco de 50 com ícone laranja (ligar e ver no mapa). */
function ContactButton({
  icon: Icon,
  label,
  onPress,
}: {
  icon: typeof Phone;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.contact}
    >
      <Icon size={ICON_MD} color={color.text.brand} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg.default },
  primary: { color: color.text.primary },
  secondary: { color: color.text.secondary },
  muted: { color: color.text.muted },
  brand: { color: color.text.brand },
  hero: { height: HERO_HEIGHT, backgroundColor: color.bg.muted },
  panel: {
    marginTop: -PANEL_OVERLAP,
    gap: spacing.lg,
    paddingTop: layout.screenMargin,
    paddingHorizontal: layout.screenMargin,
    borderTopLeftRadius: radius['2xl'],
    borderTopRightRadius: radius['2xl'],
    backgroundColor: color.bg.default,
  },
  notice: { gap: spacing.sm },
  title: { gap: spacing.sm },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  contacts: { flexDirection: 'row', gap: spacing.sm },
  contact: {
    width: CONTACT_BUTTON_SIZE,
    height: CONTACT_BUTTON_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: color.bg.surface,
  },
  section: { gap: spacing.md },
  bleed: { marginHorizontal: -layout.screenMargin },
  row: { gap: spacing.sm, paddingHorizontal: layout.screenMargin },
  dates: { gap: spacing.lg, paddingHorizontal: layout.screenMargin },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + spacing['2xs'] },
  back: { position: 'absolute', left: layout.screenMargin },
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: spacing.lg,
    paddingTop: spacing.md,
    paddingHorizontal: layout.screenMargin,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: color.bg.surface,
    ...shadow.lg,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  summaryDate: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
