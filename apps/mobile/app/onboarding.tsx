import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  Image,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { markOnboardingSeen } from '../src/onboarding';
import { color, layout, radius, spacing, typography } from '../src/theme';
import { Button } from '../src/ui';

// Sem `expo-env.d.ts` versionado, o `require` evita declarar módulos de imagem.
const photo = require('../assets/images/onboarding.png') as number;

/** Medidas fixas do Figma (13:3): parte visível da foto, deslocamento do recorte e pontos. */
const PHOTO_HEIGHT = 460;
const PHOTO_SHIFT = 72;
const PHOTO_RATIO = 782 / 1173;
const DOT_SIZE = 8;
const DOT_ACTIVE_WIDTH = 24;
const DOT_INACTIVE_OPACITY = 0.35;

const slides = [
  {
    title: 'Cortes clássicos,\nvisual moderno',
    text: 'Escolha o serviço, o profissional e o horário perfeito. Agende em segundos e chegue com hora marcada.',
  },
  {
    title: 'Seu barbeiro,\nseu horário',
    text: 'Veja os horários livres de cada profissional e marque com quem você já confia — sem ligação, sem espera.',
  },
  {
    title: 'Chegou, sentou,\ncortou',
    text: 'Confirmação na hora e pagamento direto na barbearia. Mudou o plano? Reagende ou cancele até 2 horas antes.',
  },
];

/** Onboarding (13:3, 51:2, 51:15): só para quem não entrou; os textos passam com o gesto lateral. */
export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
    setPage(Math.round(event.nativeEvent.contentOffset.x / width));

  async function finish(next: '/' | '/login') {
    await markOnboardingSeen();

    router.replace('/');
    if (next === '/login') router.push('/login');
  }

  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom + spacing['2xl'] }]}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <StatusBar style="light" />

      <View style={styles.photo}>
        <Image
          source={photo}
          style={styles.image}
          accessibilityIgnoresInvertColors
          accessible={false}
        />
        <View style={styles.fade} />
      </View>

      <View style={styles.dots} accessibilityLabel={`Página ${page + 1} de ${slides.length}`}>
        {slides.map((slide, index) => (
          <View key={slide.title} style={[styles.dot, index === page && styles.dotActive]} />
        ))}
      </View>

      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        style={styles.pager}
      >
        {slides.map((slide) => (
          <View key={slide.title} style={[styles.slide, { width }]}>
            <Text accessibilityRole="header" style={[typography.displayMd, styles.title]}>
              {slide.title}
            </Text>
            <Text style={[typography.bodyMd, styles.text]}>{slide.text}</Text>
          </View>
        ))}
      </ScrollView>

      <View style={styles.actions}>
        <Button title="Começar" onPress={() => void finish('/')} style={styles.stretch} />
        <Button
          title="Já tenho conta"
          variant="accentGhost"
          onPress={() => void finish('/login')}
          style={styles.stretch}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'flex-end',
    gap: spacing.xl,
    backgroundColor: color.bg.inverse,
  },
  photo: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: PHOTO_HEIGHT,
    overflow: 'hidden',
  },
  image: { width: '100%', height: undefined, aspectRatio: PHOTO_RATIO, marginTop: -PHOTO_SHIFT },
  // Degradê do Figma: transparente até ~74% da área visível, depois o verde do fundo.
  fade: {
    ...StyleSheet.absoluteFillObject,
    experimental_backgroundImage: `linear-gradient(to bottom, ${color.bg.inverse}00 74%, ${color.bg.inverse} 100%)`,
  },
  dots: { flexDirection: 'row', alignSelf: 'center', gap: spacing.sm },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: radius.full,
    backgroundColor: color.text.inverse,
    opacity: DOT_INACTIVE_OPACITY,
  },
  dotActive: { width: DOT_ACTIVE_WIDTH, backgroundColor: color.bg.highlight, opacity: 1 },
  pager: { flexGrow: 0 },
  slide: { gap: spacing.sm, paddingHorizontal: layout.screenMargin },
  title: { color: color.text.accent, textAlign: 'center' },
  text: { color: color.text.inverse, textAlign: 'center' },
  actions: { gap: spacing.sm, paddingHorizontal: layout.screenMargin },
  stretch: { alignSelf: 'stretch' },
});
