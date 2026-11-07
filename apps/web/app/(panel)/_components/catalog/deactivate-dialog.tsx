'use client';

import { Button } from '../../../../components/ui/button';
import type { Professional, Service } from '../../../../lib/catalog';
import { Drawer } from '../../../_components/drawer';
import { ErrorBanner } from '../../../_components/feedback';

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
    <Drawer
      modal
      title={`Desativar "${deactivate.item.name}"?`}
      locked={busy}
      onClose={onClose}
    >
      <p>
        O registro deixará de aparecer para novos agendamentos. Os agendamentos existentes serão
        mantidos.
      </p>
      <p>
        {deactivate.item.futureReservationCount ?? 0} reserva(s) futura(s) preservada(s). Você
        pode reativá-lo depois em Editar.
      </p>
      <ErrorBanner error={error} />
      <div className="form-actions">
        <Button type="button" disabled={busy} onClick={onClose}>
          Voltar
        </Button>
        <Button
          type="button"
          className="primary-action"
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? 'Desativando…' : 'Desativar'}
        </Button>
      </div>
    </Drawer>
  );
}
