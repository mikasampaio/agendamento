'use client';

import {
  ArrowRightLeft,
  BadgePercent,
  CalendarClock,
  MoreHorizontal,
  Pencil,
  Power,
  RotateCcw,
} from 'lucide-react';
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

export function CatalogActions({
  name,
  active,
  busy,
  onEdit,
  onPromotion,
  onAvailability,
  onTransfer,
  onToggle,
}: {
  name: string;
  active: boolean;
  busy: boolean;
  onEdit: () => void;
  /** Abre o serviço na aba de promoções (só serviços). */
  onPromotion?: () => void;
  onAvailability?: () => void;
  /** Mudar o profissional de unidade (só quando há mais de uma unidade acessível). */
  onTransfer?: () => void;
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

            // Open a modal only after the menu releases its focus scope and restores its trigger.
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

          {onPromotion && (
            <DropdownMenuItem
              disabled={busy}
              onSelect={() => {
                actionAfterClose.current = onPromotion;
              }}
            >
              <BadgePercent aria-hidden="true" />
              Adicionar promoção
            </DropdownMenuItem>
          )}

          {onAvailability && (
            <DropdownMenuItem
              disabled={busy}
              onSelect={() => {
                actionAfterClose.current = onAvailability;
              }}
            >
              <CalendarClock aria-hidden="true" />
              Expediente e bloqueios
            </DropdownMenuItem>
          )}

          {onTransfer && (
            <DropdownMenuItem
              disabled={busy}
              onSelect={() => {
                actionAfterClose.current = onTransfer;
              }}
            >
              <ArrowRightLeft aria-hidden="true" />
              Mudar de unidade
            </DropdownMenuItem>
          )}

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
