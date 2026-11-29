import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { AppState } from 'react-native';
import { SessionClient } from './services/session-client';

const Context = createContext<SessionClient | null>(null);
export function SessionProvider({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  );
  const [client] = useState(
    () =>
      new SessionClient(
        process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3001',
        SecureStore,
        queryClient,
      ),
  );
  useEffect(() => {
    void client.restore();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') void client.revalidate();
    });
    return () => {
      listener.remove();
      client.dispose();
    };
  }, [client]);
  return (
    <QueryClientProvider client={queryClient}>
      <Context.Provider value={client}>{children}</Context.Provider>
    </QueryClientProvider>
  );
}
export function useSession() {
  const client = useContext(Context);
  if (!client) throw new Error('SessionProvider ausente');
  const state = useSyncExternalStore(client.subscribe, client.getSnapshot);
  return { client, ...state };
}
