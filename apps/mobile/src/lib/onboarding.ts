import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';

// Só marca que a apresentação foi vista: não identifica o cliente.
const STORAGE_KEY = 'onboarding-seen';

/** `null` enquanto lê do aparelho. Falha de leitura conta como vista para não prender o usuário. */
export function useOnboardingSeen() {
  const [seen, setSeen] = useState<boolean | null>(null);

  useEffect(() => {
    SecureStore.getItemAsync(STORAGE_KEY)
      .then((value) => setSeen(value === '1'))
      .catch(() => setSeen(true));
  }, []);

  return seen;
}

export const markOnboardingSeen = () =>
  SecureStore.setItemAsync(STORAGE_KEY, '1').catch(() => undefined);
