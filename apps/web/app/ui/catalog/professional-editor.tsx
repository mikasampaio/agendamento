'use client';

import type { Professional, ProfessionalInput, Service } from '../../../lib/catalog';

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
    <form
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
      <h3>{professional ? 'Editar profissional' : 'Novo profissional'}</h3>
      {professional && (
        <p role="note">
          {professional.futureReservationCount ?? 0} reserva(s) futura(s) confirmada(s). Desativar
          preserva essas reservas e seus horários; revise a lista de atenção na agenda. Reative o
          cadastro para reagendar, ou cancele com motivo antes do início.
        </p>
      )}
      <fieldset disabled={busy}>
        <label>
          Nome
          <input
            name="name"
            required
            minLength={2}
            maxLength={100}
            defaultValue={professional?.name}
          />
        </label>
        <label>
          Apresentação
          <textarea name="bio" maxLength={2000} defaultValue={professional?.bio} />
        </label>
        <label className="check">
          <input name="active" type="checkbox" defaultChecked={professional?.active ?? true} />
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
        <button type="submit">{busy ? 'Salvando…' : 'Salvar profissional'}</button>
        <button type="button" onClick={cancel}>
          Cancelar
        </button>
      </fieldset>
    </form>
  );
}
