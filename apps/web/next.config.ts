import type { NextConfig } from 'next';

const internal = process.env.API_INTERNAL_URL;
if (internal) {
  let valid = false;
  try {
    const url = new URL(internal);
    valid = ['http:', 'https:'].includes(url.protocol) && url.origin === internal;
  } catch {
    /* Report only the variable name. */
  }
  if (!valid) {
    throw new Error('API_INTERNAL_URL deve ser uma origem HTTP/HTTPS sem caminho ou credenciais.');
  }
}

const config: NextConfig = {
  async rewrites() {
    return internal ? [{ source: '/api/:path*', destination: `${internal}/:path*` }] : [];
  },
};
export default config;
