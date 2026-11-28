'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { SelectField } from '../../../../components/form/form-field';
import { AlertDialogFooter } from '../../../../components/ui/alert-dialog';
import { Button } from '../../../../components/ui/button';
import { isSessionError } from '../../../../lib/api';
import type { Professional } from '../../../../lib/catalog';
import { useTransferProfessional } from '../../../../lib/hooks/use-units';
import type { Unit } from '../../../../lib/units';
import { ErrorBanner } from '../../../_components/feedback';
import { PanelDialog } from '../../../_components/panel-dialog';
import { useSession } from '../user-context';

/**
 * Muda o profissional de unidade. A API recusa (409) se houver reservas em andamento ou futuras e
 * desabilita os serviços da unidade antiga; depois, habilite os serviços da nova unidade.
 */
export function TransferDialog({
  professional,
  currentUnitId,
  units,
  onClose,
}: {
  professional: Professional;
  currentUnitId: number;
  units: Unit[];
  onClose: () => void;
}) {
  const { onSessionExpired } = useSession();
  const transfer = useTransferProfessional();
  const options = units
    .filter((unit) => unit.id !== currentUnitId)
    .map((unit) => ({
      value: String(unit.id),
      label: unit.active ? unit.name : `${unit.name} (inativa)`,
    }));
  const [target, setTarget] = useState(options[0]?.value ?? '');
  const error =
    transfer.isError && !isSessionError(transfer.error)
      ? transfer.error instanceof Error
        ? transfer.error.message
        : 'Não foi possível transferir.'
      : '';

  return (
    <PanelDialog
      confirm
      title={`Mudar ${professional.name} de unidade`}
      locked={transfer.isPending}
      onClose={onClose}
    >
      <p>
        Só é possível sem reservas em andamento ou futuras. Os serviços habilitados nesta unidade
        serão desabilitados; habilite os da nova unidade depois.
      </p>
      <ErrorBanner error={error} />
      <SelectField
        label="Nova unidade"
        required
        options={options}
        value={target}
        onChange={(event) => setTarget(event.target.value)}
        disabled={transfer.isPending}
      />
      <AlertDialogFooter>
        <Button type="button" variant="outline" className="rounded-full" onClick={onClose}>
          Voltar
        </Button>
        <Button
          type="button"
          className="primary-action rounded-full"
          disabled={!target || transfer.isPending}
          onClick={() =>
            transfer.mutate(
              { professionalId: professional.id, unitId: Number(target) },
              {
                onSuccess: () => {
                  toast.success(`${professional.name} mudou de unidade.`);
                  onClose();
                },
                onError: (cause) => {
                  if (isSessionError(cause)) onSessionExpired();
                },
              },
            )
          }
        >
          {transfer.isPending ? 'Transferindo…' : 'Transferir'}
        </Button>
      </AlertDialogFooter>
    </PanelDialog>
  );
}
