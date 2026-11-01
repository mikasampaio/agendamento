'use client';

import type { Service, ServiceInput } from '../../../lib/catalog';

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
    <form
      onSubmit={(event) => {
        event.preventDefault();

        const data = new FormData(event.currentTarget);

        save({
          name: String(data.get('name')),
          description: String(data.get('description')),
          priceCents: Number(data.get('priceCents')),
          durationMinutes: Number(data.get('durationMinutes')),
          active: data.has('active'),
        });
      }}
    >
      <h3>{service ? 'Editar serviço' : 'Novo serviço'}</h3>
      {service && (
        <p role="note">
          {service.futureReservationCount ?? 0} reserva(s) futura(s) confirmada(s). Desativar
          preserva essas reservas e seus horários; revise a lista de atenção na agenda. Reative o
          cadastro para reagendar, ou cancele com motivo antes do início.
        </p>
      )}
      <fieldset disabled={busy}>
        <label>
          Nome
          <input name="name" required minLength={2} maxLength={100} defaultValue={service?.name} />
        </label>
        <label>
          Descrição
          <textarea name="description" maxLength={2000} defaultValue={service?.description} />
        </label>
        <label>
          Valor em centavos (4500 = R$ 45,00)
          <input
            name="priceCents"
            type="number"
            required
            min={0}
            max={2147483647}
            step={1}
            defaultValue={service?.priceCents ?? 0}
          />
        </label>
        <label>
          Duração em minutos
          <input
            name="durationMinutes"
            type="number"
            required
            min={1}
            max={1440}
            step={1}
            defaultValue={service?.durationMinutes ?? 30}
          />
        </label>
        <label className="check">
          <input name="active" type="checkbox" defaultChecked={service?.active ?? true} />
          Ativo no catálogo
        </label>
        <button type="submit">{busy ? 'Salvando…' : 'Salvar serviço'}</button>
        <button type="button" onClick={cancel}>
          Cancelar
        </button>
      </fieldset>
    </form>
  );
}
