'use client';

import type { Establishment } from '../../../lib/catalog';

export function EstablishmentEditor({
  establishment,
  busy,
  save,
}: {
  establishment: Establishment;
  busy: boolean;
  save: (input: Establishment) => void;
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();

        const data = new FormData(event.currentTarget);

        save({
          name: String(data.get('name')),
          address: String(data.get('address')),
          phone: String(data.get('phone')),
          timezone: String(data.get('timezone')),
        });
      }}
    >
      <fieldset disabled={busy}>
        <label>
          Nome
          <input
            name="name"
            required
            minLength={2}
            maxLength={100}
            defaultValue={establishment.name}
          />
        </label>
        <label>
          Endereço
          <textarea
            name="address"
            required
            minLength={5}
            maxLength={500}
            defaultValue={establishment.address}
          />
        </label>
        <label>
          Telefone
          <input
            name="phone"
            type="tel"
            required
            minLength={8}
            maxLength={25}
            defaultValue={establishment.phone}
          />
        </label>
        <label>
          Fuso horário IANA
          <input
            name="timezone"
            required
            maxLength={100}
            placeholder="America/Sao_Paulo"
            defaultValue={establishment.timezone}
          />
        </label>
        <button type="submit">{busy ? 'Salvando…' : 'Salvar estabelecimento'}</button>
      </fieldset>
    </form>
  );
}
