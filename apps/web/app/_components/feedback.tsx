import type { ReactNode } from 'react';
import { Button } from '../../components/ui/button';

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
