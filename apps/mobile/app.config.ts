import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  if (process.env.EAS_BUILD === 'true') {
    let valid = false;
    try {
      const url = new URL(process.env.EXPO_PUBLIC_API_URL ?? '');
      valid = url.protocol === 'https:' && url.origin === process.env.EXPO_PUBLIC_API_URL;
    } catch {
      /* Report the variable name without its content. */
    }
    if (!valid) throw new Error('EXPO_PUBLIC_API_URL deve ser uma origem HTTPS no build EAS.');
  }
  return {
    ...config,
    name: config.name ?? 'Barbearia',
    slug: config.slug ?? 'barbearia-portfolio',
  };
};
