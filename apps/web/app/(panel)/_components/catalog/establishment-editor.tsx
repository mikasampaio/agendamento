'use client';

import { useState } from 'react';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { Textarea } from '../../../../components/ui/textarea';
import type { Establishment } from '../../../../lib/catalog';
import { Icon } from '../../../_components/panel-ui';

export function EstablishmentEditor({
  establishment,
  busy,
  save,
}: {
  establishment: Establishment;
  busy: boolean;
  save: (input: Establishment) => void;
}) {
  const [values, setValues] = useState(establishment);
  const dirty = JSON.stringify(values) !== JSON.stringify(establishment);

  return (
    <form
      className="settings-form"
      data-dirty={dirty}
      onSubmit={(event) => {
        event.preventDefault();
        save(values);
      }}
    >
      <div className="settings-columns">
        <fieldset className="settings-fields" disabled={busy}>
          <section className="settings-card">
            <h2>Estabelecimento</h2>
            <p>Nome e contato exibidos para os clientes no aplicativo.</p>
            <div className="field-pair">
              <label>
                Nome da barbearia *
                <Input
                  name="name"
                  required
                  minLength={2}
                  maxLength={100}
                  value={values.name}
                  onChange={(event) => setValues({ ...values, name: event.target.value })}
                />
              </label>
              <label>
                Telefone de contato *
                <Input
                  name="phone"
                  type="tel"
                  required
                  minLength={8}
                  maxLength={25}
                  value={values.phone}
                  onChange={(event) => setValues({ ...values, phone: event.target.value })}
                />
                <small>Com DDD.</small>
              </label>
            </div>
          </section>
          <section className="settings-card">
            <h2>Endereço</h2>
            <p>Ajude o cliente a chegar à barbearia.</p>
            <label>
              Endereço completo *
              <Textarea
                name="address"
                required
                minLength={5}
                maxLength={500}
                value={values.address}
                onChange={(event) => setValues({ ...values, address: event.target.value })}
              />
              <small>
                Inclua rua, número, complemento, bairro, cidade, UF e CEP. A API armazena o endereço
                em um único campo.
              </small>
            </label>
          </section>
          <section className="settings-card">
            <h2>Fuso horário</h2>
            <label>
              Fuso horário *
              <Input
                name="timezone"
                required
                maxLength={100}
                value={values.timezone}
                onChange={(event) => setValues({ ...values, timezone: event.target.value })}
                placeholder="America/Sao_Paulo"
              />
              <small>Define o horário usado na agenda, nos bloqueios e no aplicativo.</small>
            </label>
          </section>
        </fieldset>
        <aside className="settings-card policy-card">
          <h2>Políticas de agendamento</h2>
          <span className="status-badge badge-CANCELLED">Somente leitura</span>
          <p>Regras fixas da primeira versão, aplicadas às reservas feitas pelo aplicativo.</p>
          <dl>
            <div>
              <Icon name="clock" />
              <dt>Antecedência mínima</dt>
              <dd>1 hora antes do horário</dd>
            </div>
            <div>
              <Icon name="grid" />
              <dt>Janela de reservas</dt>
              <dd>Até 30 dias à frente</dd>
            </div>
            <div>
              <Icon name="clock" />
              <dt>Cancelar ou reagendar pelo cliente</dt>
              <dd>Até 2 horas antes do horário</dd>
            </div>
          </dl>
          <small>Ajustes nas políticas não estão disponíveis nesta versão.</small>
        </aside>
      </div>
      <div className="save-bar">
        <span>{dirty ? 'Alterações não salvas' : 'Nenhuma alteração pendente'}</span>
        <div>
          <Button type="button" disabled={busy || !dirty} onClick={() => setValues(establishment)}>
            Descartar alterações
          </Button>
          <Button className="primary-action" type="submit" disabled={busy || !dirty}>
            {busy ? 'Salvando…' : 'Salvar alterações'}
          </Button>
        </div>
      </div>
    </form>
  );
}
