'use client';

import { History, MoreHorizontal, Pencil, Power, RotateCcw, Wallet } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../../../components/ui/dropdown-menu';
import { usePanelSurface } from '../../../../lib/use-panel-surface';

/** Menu de ações do cliente na tabela, no mesmo padrão de `CatalogActions`. */
export function ClientActions({
  name,
  active,
  busy,
  onEdit,
  onPayments,
  onHistory,
  onToggle,
}: {
  name: string;
  active: boolean;
  busy: boolean;
  onEdit: () => void;
  onPayments: () => void;
  onHistory: () => void;
  onToggle: () => void;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const actionAfterClose = useRef<(() => void) | null>(null);
  const { anchor, container, visible } = usePanelSurface();

  useEffect(() => {
    if (!visible) {
      actionAfterClose.current = null;
      setOpen(false);
    }
  }, [visible]);

  return (
    <>
      <span ref={anchor} hidden />
      <DropdownMenu open={open && visible} onOpenChange={setOpen}>
        <DropdownMenuTrigger asChild>
          <Button
            ref={trigger}
            type="button"
            variant="ghost"
            className="size-10! min-h-0! rounded-full! border-0! bg-transparent! p-0! text-muted-foreground hover:bg-muted! hover:text-foreground!"
            disabled={busy}
            aria-label={`Ações de ${name}`}
          >
            <MoreHorizontal className="size-5" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          container={container}
          align="end"
          className="min-w-56"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            const action = actionAfterClose.current;
            actionAfterClose.current = null;

            if (!trigger.current?.isConnected || trigger.current.closest('[hidden]')) return;

            // Abre o modal só depois do menu devolver o foco ao gatilho.
            trigger.current.focus();
            action?.();
          }}
        >
          <DropdownMenuItem
            disabled={busy}
            onSelect={() => {
              actionAfterClose.current = onEdit;
            }}
          >
            <Pencil aria-hidden="true" />
            Editar
          </DropdownMenuItem>

          <DropdownMenuItem
            disabled={busy}
            onSelect={() => {
              actionAfterClose.current = onPayments;
            }}
          >
            <Wallet aria-hidden="true" />
            Registrar pagamento
          </DropdownMenuItem>

          <DropdownMenuItem
            disabled={busy}
            onSelect={() => {
              actionAfterClose.current = onHistory;
            }}
          >
            <History aria-hidden="true" />
            Histórico de atendimentos
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            disabled={busy}
            variant={active ? 'destructive' : 'default'}
            onSelect={() => {
              actionAfterClose.current = onToggle;
            }}
          >
            {active ? <Power aria-hidden="true" /> : <RotateCcw aria-hidden="true" />}
            {active ? 'Desativar' : 'Reativar'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
