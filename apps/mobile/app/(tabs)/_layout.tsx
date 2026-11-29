import { Tabs } from 'expo-router';
import { FloatingTabBar } from '../../src/components/ui';

// Abas padrão do Expo Router: cada tela preserva seu próprio estado; a barra é a pílula flutuante.
export default function TabsLayout() {
  return <Tabs screenOptions={{ headerShown: false }} tabBar={() => <FloatingTabBar />} />;
}
