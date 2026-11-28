'use client';

import { AlertDialogFooter } from '../../../../components/ui/alert-dialog';
import { Button } from '../../../../components/ui/button';
import type { Professional, Service } from '../../../../lib/catalog';
import { ErrorBanner } from '../../../_components/feedback';
import { PanelDialog } from '../../../_components/panel-dialog';

export function DeactivateDialog({
  deactivate,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  deactivate: { kind: 'services' | 'professionals'; item: Service | Professional };
  busy: boolean;
  error: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <PanelDialog
      confirm
      title={`Desativar "${deactivate.item.name}"?`}
      locked={busy}
      onClose={onClose}
    >
      <p>
        O registro deixará de aparecer para novos agendamentos. Os agendamentos existentes serão
        mantidos.
      </p>
      <p>
        {deactivate.item.futureReservationCount ?? 0} reserva(s) futura(s) preservada(s). Você pode
        reativá-lo depois em Editar.
      </p>
      <ErrorBanner error={error} />
      <AlertDialogFooter>
        <Button
          type="button"
          variant="outline"
          className="rounded-full"
          disabled={busy}
          onClick={onClose}
        >
          Voltar
        </Button>
        <Button
          type="button"
          variant="destructive"
          className="rounded-full"
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? 'Desativando…' : 'Desativar'}
        </Button>
      </AlertDialogFooter>
    </PanelDialog>
  );
}
