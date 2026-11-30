import { ArrowLeft, Lock } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '../../components/ui/button';

/** Tela de acesso negado: papel sem permissão para a área (a autorização real é do servidor). */
export function AccessDenied({ description }: { description?: string }) {
  return (
    <div className="grid min-h-[60dvh] place-items-center px-6 py-12" role="alert">
      <div className="flex max-w-md flex-col items-center gap-6 text-center">
        <span
          className="grid size-20 place-items-center rounded-full bg-accent ring-8 ring-accent/40"
          aria-hidden="true"
        >
          <Lock className="size-9 text-primary" />
        </span>

        <div className="grid gap-2">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Acesso negado</h2>
          <p className="text-muted-foreground">
            {description ??
              'Você não tem permissão para acessar esta área. Se achar que é um engano, fale com o dono da rede.'}
          </p>
        </div>

        <Link href="/agenda" className="primary-action rounded-full px-5 py-2.5">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Voltar para a agenda
        </Link>
      </div>
    </div>
  );
}

export function ErrorBanner({ error, onRetry }: { error: string; onRetry?: () => void }) {
  if (!error) return null;

  return (
    <p className="error-notice" role="alert">
      {error}
      {onRetry && (
        <>
          {' '}
          <Button type="button" onClick={onRetry}>
            Tentar novamente
          </Button>
        </>
      )}
    </p>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-panel">
      {icon}
      <h2>{title}</h2>
      {description && <p>{description}</p>}
      {children}
    </div>
  );
}
