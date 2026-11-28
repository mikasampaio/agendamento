'use client';

import { X } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../components/ui/alert-dialog';
import { Button } from '../../components/ui/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '../../components/ui/dialog';
import { usePanelSurface } from '../../lib/use-panel-surface';
import { cn } from '../../lib/utils';

/**
 * Modal do painel de gestão: formulário/detalhe (shadcn Dialog) ou confirmação curta
 * (shadcn AlertDialog, com `confirm`).
 *
 * - `locked` impede fechar enquanto algo é salvo.
 * - Fechar com um `form[data-dirty="true"]` dentro pede confirmação antes de descartar.
 * - Durante a revalidação da sessão o conteúdo privado é ocultado (sem desmontar, preservando
 *   rascunhos) e o modal mostra apenas texto público com "Tentar novamente".
 * - O foco volta ao elemento que abriu o modal.
 */
export function PanelDialog({
  title,
  subtitle,
  children,
  locked,
  onClose,
  confirm = false,
  wide = false,
}: {
  /** Confirmação curta (AlertDialog): sem ✕, com as ações no próprio conteúdo. */
  confirm?: boolean;
  /** Editor amplo, com fundo neutro como as telas do painel. */
  wide?: boolean;
  title: string;
  subtitle?: string;
  children: ReactNode;
  locked: boolean;
  onClose: () => void;
}) {
  const [discard, setDiscard] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const privateFocus = useRef<HTMLElement | null>(null);
  const { anchor, container, visible } = usePanelSurface();

  useEffect(() => {
    origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }, []);

  useEffect(() => {
    const element = content.current;

    if (!element) return;

    if (!visible) {
      element.querySelector<HTMLButtonElement>('[data-session-retry]')?.focus();
      return;
    }

    if (privateFocus.current?.isConnected) privateFocus.current.focus();

    const rememberFocus = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement && element.contains(event.target))
        privateFocus.current = event.target;
    };

    document.addEventListener('focusin', rememberFocus);

    return () => document.removeEventListener('focusin', rememberFocus);
  }, [visible]);

  function requestClose() {
    if (locked || !visible) return;

    if (content.current?.querySelector('form[data-dirty="true"]')) setDiscard(true);
    else onClose();
  }

  function restoreFocus(event: Event) {
    event.preventDefault();

    if (origin.current?.isConnected && !origin.current.closest('[hidden]')) origin.current.focus();
  }

  function closeOnEscape(event: KeyboardEvent) {
    event.preventDefault();
    requestClose();
  }

  const heading = visible ? title : 'Verificação de sessão';
  const description = visible
    ? (subtitle ?? 'Revise os dados antes de confirmar.')
    : 'Conteúdo oculto até verificar sua sessão.';
  const showDescription = Boolean(subtitle) && visible;

  const sessionCheck = !visible && (
    <div role="status" className="grid gap-4">
      <p>Conteúdo oculto até verificar sua sessão.</p>
      <Button
        type="button"
        variant="outline"
        data-session-retry=""
        className="justify-self-start rounded-full"
        onClick={() => window.dispatchEvent(new Event('focus'))}
      >
        Tentar novamente
      </Button>
    </div>
  );

  return (
    <>
      <span ref={anchor} hidden data-panel-surface-anchor="" />

      {container && !confirm && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) requestClose();
          }}
        >
          <DialogContent
            ref={content}
            container={container}
            className={cn('text-base leading-6', wide && 'w-[min(1100px,calc(100%-32px))]')}
            onEscapeKeyDown={closeOnEscape}
            onCloseAutoFocus={restoreFocus}
            onOpenAutoFocus={(event) => {
              // Foca o próprio modal (não o ✕): o título é anunciado e Tab entra no conteúdo.
              event.preventDefault();
              content.current?.focus();
            }}
          >
            <DialogHeader>
              <div className="grid gap-1">
                <DialogTitle>{heading}</DialogTitle>
                <DialogDescription className={cn(!showDescription && 'sr-only')}>
                  {description}
                </DialogDescription>
              </div>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="-mr-2 size-10 flex-none rounded-full text-muted-foreground hover:text-foreground"
                disabled={locked || !visible}
                aria-label={
                  visible ? `Fechar ${title.toLowerCase()}` : 'Fechar verificação de sessão'
                }
                onClick={requestClose}
              >
                <X className="size-5" aria-hidden="true" />
              </Button>
            </DialogHeader>

            <DialogBody hidden={!visible} className={cn(wide && 'bg-muted')}>
              {children}
            </DialogBody>
            {sessionCheck && <DialogBody>{sessionCheck}</DialogBody>}
          </DialogContent>
        </Dialog>
      )}

      {container && confirm && (
        <AlertDialog
          open
          onOpenChange={(open) => {
            if (!open) requestClose();
          }}
        >
          <AlertDialogContent
            ref={content}
            container={container}
            className="text-base leading-6"
            onEscapeKeyDown={closeOnEscape}
            onCloseAutoFocus={restoreFocus}
            onOpenAutoFocus={(event) => {
              // Foca a primeira ação disponível (normalmente "Voltar"/"Cancelar"), não a destrutiva.
              event.preventDefault();

              const buttons =
                content.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ??
                [];

              [...buttons].find((button) => button.getClientRects().length > 0)?.focus();
            }}
          >
            <AlertDialogHeader>
              <AlertDialogTitle>{heading}</AlertDialogTitle>
              <AlertDialogDescription className={cn(!showDescription && 'sr-only')}>
                {description}
              </AlertDialogDescription>
            </AlertDialogHeader>

            <div hidden={!visible} className="grid gap-4">
              {children}
            </div>
            {sessionCheck}
          </AlertDialogContent>
        </AlertDialog>
      )}

      {discard && (
        <PanelDialog
          confirm
          title="Descartar alterações?"
          locked={false}
          onClose={() => setDiscard(false)}
        >
          <p>As alterações não salvas serão perdidas.</p>
          <AlertDialogFooter>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => setDiscard(false)}
            >
              Continuar editando
            </Button>
            <Button type="button" variant="destructive" className="rounded-full" onClick={onClose}>
              Descartar
            </Button>
          </AlertDialogFooter>
        </PanelDialog>
      )}
    </>
  );
}
