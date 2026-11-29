import { router } from 'expo-router';

/** Volta para a tela anterior ou, sem histórico (link direto), para o início. */
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
