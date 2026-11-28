'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from './ui/button';

// `.panel-main button` (panel.css, fora de camadas) vence utilitários; `!` mantém o botão de ícone.
const pageButton =
  'size-9! min-h-0! rounded-full! border! border-input! bg-white! p-0! text-foreground! hover:bg-muted! disabled:opacity-40';

/** "1–20 de 43" com anterior/próxima; some quando tudo cabe em uma página. */
export function Pagination({
  page,
  pageSize,
  total,
  disabled,
  label,
  onPage,
  className,
}: {
  page: number;
  pageSize: number;
  total: number;
  disabled?: boolean;
  /** Ex.: "agendamentos" — usado nos rótulos acessíveis. */
  label: string;
  onPage: (page: number) => void;
  className?: string;
}) {
  if (total <= pageSize) return null;

  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <nav
      aria-label={`Paginação de ${label}`}
      className={cn('flex items-center justify-end gap-3 text-sm text-muted-foreground', className)}
    >
      <span aria-live="polite">
        {first}–{last} de {total}
      </span>
      <Button
        type="button"
        variant="outline"
        className={pageButton}
        aria-label={`Página anterior de ${label}`}
        disabled={disabled || page <= 1}
        onClick={() => onPage(page - 1)}
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="outline"
        className={pageButton}
        aria-label={`Próxima página de ${label}`}
        disabled={disabled || last >= total}
        onClick={() => onPage(page + 1)}
      >
        <ChevronRight className="size-4" aria-hidden="true" />
      </Button>
    </nav>
  );
}
