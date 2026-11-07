'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../../../components/ui/dropdown-menu';
import { usePanelSurface } from '../../../../lib/use-panel-surface';
import { Icon } from '../../../_components/panel-ui';

export function CatalogActions({
  name,
  active,
  busy,
  onEdit,
  onAvailability,
  onToggle,
}: {
  name: string;
  active: boolean;
  busy: boolean;
  onEdit: () => void;
  onAvailability?: () => void;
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
            className="icon-button"
            disabled={busy}
            aria-label={`Ações de ${name}`}
          >
            <Icon name="more" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          container={container}
          align="end"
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
            Editar
          </DropdownMenuItem>
          {onAvailability && (
            <DropdownMenuItem
              disabled={busy}
              onSelect={() => {
                actionAfterClose.current = onAvailability;
              }}
            >
              Expediente e bloqueios
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            disabled={busy}
            onSelect={() => {
              actionAfterClose.current = onToggle;
            }}
          >
            {active ? 'Desativar' : 'Reativar'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
