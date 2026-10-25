import { Stack } from 'expo-router';
import { SessionProvider } from '../src/session';
export default function RootLayout() {
  return (
    <SessionProvider>
      <Stack screenOptions={{ headerTitle: 'Barbearia' }} />
    </SessionProvider>
  );
}
