import type { ReactNode } from 'react';
import { Brand } from './panel-ui';

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <aside className="auth-brand">
        <Brand />
        <div className="auth-brand-message">
          <h2>A agenda da barbearia, organizada.</h2>
          <p>
            Acompanhe atendimentos, horários livres e bloqueios de cada profissional em um só lugar.
          </p>
        </div>
        <small>Acesso restrito ao gestor do estabelecimento.</small>
        <span className="auth-pole" aria-hidden="true" />
      </aside>
      <div className="auth-content">
        <div className="auth-card">{children}</div>
      </div>
    </main>
  );
}
