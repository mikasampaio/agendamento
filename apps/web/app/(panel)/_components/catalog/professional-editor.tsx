'use client';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { Switch } from '../../../../components/ui/switch';
import { Textarea } from '../../../../components/ui/textarea';

import type { Professional, ProfessionalInput, Service } from '../../../../lib/catalog';
import { DraftForm } from '../../../_components/draft-form';
import { Icon } from '../../../_components/panel-ui';

export function ProfessionalEditor({
  professional,
  services,
  busy,
  save,
  cancel,
}: {
  professional: Professional | null;
  services: Service[];
  busy: boolean;
  save: (input: ProfessionalInput) => void;
  cancel: () => void;
}) {
  return (
    <DraftForm
      onSubmit={(event) => {
        event.preventDefault();

        const data = new FormData(event.currentTarget);

        save({
          name: String(data.get('name')),
          bio: String(data.get('bio')),
          active: data.has('active'),
          serviceIds: data.getAll('services').map(String),
        });
      }}
    >
      <p className="sr-only">Aparece no aplicativo quando ativo e com serviços.</p>
      <div className="photo-placeholder">
        <span className="photo-avatar">
          <Icon name="person" />
        </span>
        <span>
          Foto (opcional)<small>Sem foto, o app mostra as iniciais do nome.</small>
        </span>
        <Button type="button" disabled>
          Enviar foto
        </Button>
      </div>
      <p className="field-help">Envio de foto indisponível nesta versão.</p>
      {professional && (
        <p role="note">
          {professional.futureReservationCount ?? 0} reserva(s) futura(s) confirmada(s). Desativar
          preserva essas reservas e seus horários; revise a lista de atenção na agenda. Reative o
          cadastro para reagendar, ou cancele com motivo antes do início.
        </p>
      )}
      <fieldset className="editor-fields" disabled={busy}>
        <label>
          Nome do profissional *
          <Input
            name="name"
            required
            minLength={2}
            maxLength={100}
            defaultValue={professional?.name}
          />
        </label>
        <label>
          Apresentação
          <Textarea name="bio" maxLength={2000} defaultValue={professional?.bio} />
        </label>
        <label className="check switch-field">
          <Switch
            name="active"
            aria-label="Ativo no catálogo"
            defaultChecked={professional?.active ?? true}
          />
          Ativo
        </label>
        <fieldset>
          <legend>Serviços que pode atender</legend>
          {!services.length && <p>Cadastre serviços para habilitar este profissional.</p>}
          {services.map((service) => (
            <label className="check" key={service.id}>
              <input
                name="services"
                type="checkbox"
                value={service.id}
                defaultChecked={professional?.serviceIds.includes(service.id)}
              />
              {service.name}
              {service.active ? '' : ' (inativo; não aparece no app)'}
            </label>
          ))}
        </fieldset>
        <small>
          Inativo: não recebe novas reservas. Histórico e agendamentos existentes são mantidos.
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
