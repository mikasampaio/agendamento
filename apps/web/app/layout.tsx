import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './tailwind.css';
import './styles.css';
import './panel.css';
import './auth.css';

export const metadata: Metadata = {
  title: 'Barbearia | Acesso',
  description: 'Painel da barbearia',
  referrer: 'no-referrer',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
