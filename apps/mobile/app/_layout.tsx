// Importa só os pesos usados: o índice do pacote embute todos no bundle.
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_600SemiBold } from '@expo-google-fonts/manrope/600SemiBold';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { TitanOne_400Regular } from '@expo-google-fonts/titan-one/400Regular';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider } from '../src/session';
import { color, typography } from '../src/theme';
import { UnitProvider } from '../src/units';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    TitanOne_400Regular,
  });

  // Falha ao carregar fontes não bloqueia o app: o sistema usa a fonte padrão.
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SessionProvider>
        <UnitProvider>
          <Stack
            screenOptions={{
              headerTitle: 'Barbearia',
              headerStyle: { backgroundColor: color.bg.default },
              headerTintColor: color.text.primary,
              headerTitleStyle: { fontFamily: typography.h4.fontFamily },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: color.bg.default },
            }}
          />
        </UnitProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
