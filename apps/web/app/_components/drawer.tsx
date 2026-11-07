'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from '../../components/ui/alert-dialog';
import { Button } from '../../components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../../components/ui/sheet';
import { usePanelSurface } from '../../lib/use-panel-surface';
import { Icon } from './panel-ui';

export function Drawer({
  title,
  subtitle,
  children,
  locked,
  onClose,
  modal = false,
}: {
  modal?: boolean;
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

  const Root = modal ? AlertDialog : Sheet;
  const Content = modal ? AlertDialogContent : SheetContent;
  const Title = modal ? AlertDialogTitle : SheetTitle;
  const Description = modal ? AlertDialogDescription : SheetDescription;

  return (
    <>
      <span ref={anchor} hidden data-panel-surface-anchor="" />
      {container && (
        <Root
          open
          onOpenChange={(open) => {
            if (!open) requestClose();
          }}
        >
          <Content
            ref={content}
            container={container}
            className={modal ? 'panel-drawer panel-modal' : 'panel-drawer'}
            onEscapeKeyDown={(event) => {
              event.preventDefault();
              requestClose();
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (origin.current?.isConnected && !origin.current.closest('[hidden]'))
                origin.current.focus();
            }}
            onOpenAutoFocus={
              modal
                ? (event) => {
                    event.preventDefault();
                    const buttons =
                      content.current?.querySelectorAll<HTMLButtonElement>(
                        'button:not([disabled])',
                      ) ?? [];
                    [...buttons].find((button) => button.getClientRects().length > 0)?.focus();
                  }
                : undefined
            }
          >
            <header className="drawer-header">
              <div>
                <Title>{visible ? title : 'Verificação de sessão'}</Title>
                <Description className={subtitle && visible ? undefined : 'sr-only'}>
                  {visible
                    ? (subtitle ?? 'Revise os dados antes de confirmar.')
                    : 'Conteúdo oculto até verificar sua sessão.'}
                </Description>
              </div>
              <Button
                type="button"
                disabled={locked || !visible}
                aria-label={
                  visible ? `Fechar ${title.toLowerCase()}` : 'Fechar verificação de sessão'
                }
                onClick={requestClose}
              >
                <Icon name="close" />
              </Button>
            </header>
            <div hidden={!visible} className="drawer-content">
              {children}
            </div>
            {!visible && (
              <div className="drawer-content" role="status">
                <p>Conteúdo oculto até verificar sua sessão.</p>
                <Button
                  type="button"
                  data-session-retry=""
                  onClick={() => window.dispatchEvent(new Event('focus'))}
                >
                  Tentar novamente
                </Button>
              </div>
            )}
          </Content>
        </Root>
      )}
      {discard && (
        <Drawer
          modal
          title="Descartar alterações?"
          locked={false}
          onClose={() => setDiscard(false)}
        >
          <p>As alterações não salvas serão perdidas.</p>
          <div className="form-actions">
            <Button type="button" onClick={() => setDiscard(false)}>
              Continuar editando
            </Button>
            <Button className="primary-action" type="button" onClick={onClose}>
              Descartar
            </Button>
          </div>
        </Drawer>
      )}
    </>
  );
}
