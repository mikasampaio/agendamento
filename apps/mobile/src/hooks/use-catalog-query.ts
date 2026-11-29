import { useQuery } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';

/** Consulta pública com revalidação ao focar a tela e ao app voltar ao primeiro plano. */
export function useCatalogQuery<T>(path: string, load: (signal: AbortSignal) => Promise<T>) {
  const query = useQuery({
    queryKey: ['public-catalog', path],
    queryFn: ({ signal }) => load(signal),
    staleTime: 0,
  });

  const { refetch } = query;

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refetch();
    });

    return () => subscription.remove();
  }, [refetch]);

  return query;
}
