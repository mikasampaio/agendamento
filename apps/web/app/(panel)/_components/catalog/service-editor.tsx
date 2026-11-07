'use client';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { Switch } from '../../../../components/ui/switch';
import { Textarea } from '../../../../components/ui/textarea';

import type { Service, ServiceInput } from '../../../../lib/catalog';
import { DraftForm } from '../../../_components/draft-form';

export function ServiceEditor({
  service,
  busy,
  save,
  cancel,
}: {
  service: Service | null;
  busy: boolean;
  save: (input: ServiceInput) => void;
  cancel: () => void;
}) {
  return (
    <DraftForm
      onSubmit={(event) => {
        event.preventDefault();

        const data = new FormData(event.currentTarget);

        save({
          name: String(data.get('name')),
          description: String(data.get('description')),
          priceCents: Math.round(Number(data.get('price')) * 100),
          durationMinutes: Number(data.get('durationMinutes')),
          active: data.has('active'),
        });
      }}
    >
      <p className="sr-only">Serviços ativos aparecem no aplicativo.</p>
      {service && (
        <p role="note">
          {service.futureReservationCount ?? 0} reserva(s) futura(s) confirmada(s). Desativar
          preserva essas reservas e seus horários; revise a lista de atenção na agenda. Reative o
          cadastro para reagendar, ou cancele com motivo antes do início.
        </p>
      )}
      <fieldset className="editor-fields" disabled={busy}>
        <label>
          Nome do serviço *
          <Input
            name="name"
            required
            minLength={2}
            maxLength={100}
            placeholder="Ex.: Corte masculino"
            defaultValue={service?.name}
          />
        </label>
        <label>
          Descrição
          <Textarea
            name="description"
            maxLength={2000}
            placeholder="Ex.: Corte com máquina e tesoura, finalizado com secador."
            defaultValue={service?.description}
          />
        </label>
        <div className="field-pair">
          <label>
            Duração (minutos) *
            <Input
              name="durationMinutes"
              type="number"
              required
              min={1}
              max={1440}
              step={1}
              defaultValue={service?.durationMinutes ?? 30}
            />
            <small>De 1 a 1440 minutos.</small>
          </label>
          <label>
            Valor (R$) *
            <Input
              name="price"
              type="number"
              required
              min={0}
              max={21474836.47}
              step="0.01"
              defaultValue={service ? (service.priceCents / 100).toFixed(2) : ''}
              placeholder="Ex.: 45,00"
            />
            <small>Cobrado no estabelecimento.</small>
          </label>
        </div>
        <label className="check switch-field">
          <Switch
            name="active"
            aria-label="Ativo no catálogo"
            defaultChecked={service?.active ?? true}
          />
          Ativo no catálogo
        </label>
        <small>
          Ativo: aparece no aplicativo para novos agendamentos. Inativo: deixa de aparecer, mas os
          agendamentos existentes são mantidos.
        </small>
        <div className="form-actions">
          <Button type="button" onClick={cancel}>
            Cancelar
          </Button>
          <Button className="primary-action" type="submit">
            {busy ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </fieldset>
    </DraftForm>
  );
}
