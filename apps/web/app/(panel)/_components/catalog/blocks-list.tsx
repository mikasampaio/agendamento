'use client';

import { useState } from 'react';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { TabsContent } from '../../../../components/ui/tabs';
import type { AvailabilityConfiguration, Professional, TimeInterval } from '../../../../lib/catalog';
import { Drawer } from '../../../_components/drawer';
import { Icon } from '../../../_components/panel-ui';

let nextKey = 0;
const uiKey = () => `block-${nextKey++}`;

type EditorConfiguration = {
  weekly: { weekday: number; intervals: (TimeInterval & { key: string })[] }[];
  blocks: (AvailabilityConfiguration['blocks'][number] & { key: string })[];
};

export function BlocksList({
  professional,
  configuration,
  busy,
  error,
  onError,
  onSave,
}: {
  professional: Professional;
  configuration: EditorConfiguration;
  busy: boolean;
  error: string;
  onError: (error: string) => void;
  onSave: (next: EditorConfiguration) => void;
}) {
  const [blockOpen, setBlockOpen] = useState(false);
  const [removeKey, setRemoveKey] = useState<string | null>(null);

  return (
    <>
      <TabsContent value="blocks">
        <div className="blocks-toolbar">
          <div>
            <h2>Bloqueios cadastrados</h2>
            <p>
              Períodos em que {professional.name} não atende, além das folgas do expediente.
            </p>
          </div>
          <Button
            className="primary-action"
            type="button"
            disabled={busy}
            onClick={() => setBlockOpen(true)}
          >
            <Icon name="plus" />
            Novo bloqueio
          </Button>
        </div>
        <div className="catalog-table-wrap">
          <table className="panel-table">
            <caption className="sr-only">Bloqueios de {professional.name}</caption>
            <thead>
              <tr>
                <th scope="col">Data</th>
                <th scope="col">Intervalo</th>
                <th scope="col">Motivo</th>
                <th scope="col">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {configuration.blocks.map((block) => (
                <tr key={block.key}>
                  <td data-label="Data">
                    {new Intl.DateTimeFormat('pt-BR', {
                      dateStyle: 'full',
                      timeZone: 'UTC',
                    }).format(new Date(`${block.date}T12:00:00Z`))}
                  </td>
                  <td data-label="Intervalo">
                    {block.start} – {block.end}
                  </td>
                  <td data-label="Motivo">{block.reason}</td>
                  <td>
                    <Button
                      className="danger-action"
                      type="button"
                      disabled={busy}
                      onClick={() => setRemoveKey(block.key)}
                    >
                      <Icon name="trash" />
                      Remover
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!configuration.blocks.length && (
            <div className="empty-panel">
              <Icon name="blocked" />
              <h2>Nenhum bloqueio cadastrado</h2>
              <p>Adicione um período de indisponibilidade para este profissional.</p>
            </div>
          )}
        </div>
      </TabsContent>
      {blockOpen && (
        <Drawer title="Novo bloqueio" locked={busy} onClose={() => setBlockOpen(false)}>
          {error && <p role="alert">{error}</p>}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const start = String(data.get('start'));
              const end = String(data.get('end'));
              if (end <= start) {
                onError('O término deve ser posterior ao início.');
                return;
              }
              onSave({
                ...configuration,
                blocks: [
                  ...configuration.blocks,
                  {
                    date: String(data.get('date')),
                    start,
                    end,
                    reason: String(data.get('reason')),
                    key: uiKey(),
                  },
                ],
              });
            }}
          >
            <p>O período será aplicado a {professional.name}, no fuso do estabelecimento.</p>
            <fieldset className="editor-fields" disabled={busy}>
              <label>
                Data *<Input name="date" type="date" required />
              </label>
              <div className="field-pair">
                <label>
                  Início *
                  <Input name="start" type="time" step="900" required defaultValue="09:00" />
                </label>
                <label>
                  Término *
                  <Input name="end" type="time" step="900" required defaultValue="18:00" />
                </label>
              </div>
              <label>
                Motivo *<Input name="reason" required maxLength={200} />
              </label>
              <div className="form-actions">
                <Button type="button" onClick={() => setBlockOpen(false)}>
                  Cancelar
                </Button>
                <Button className="primary-action" type="submit">
                  {busy ? 'Salvando…' : 'Salvar bloqueio'}
                </Button>
              </div>
            </fieldset>
          </form>
        </Drawer>
      )}
      {removeKey && (
        <Drawer
          modal
          title="Remover bloqueio?"
          locked={busy}
          onClose={() => setRemoveKey(null)}
        >
          <p>
            Este período voltará a seguir o expediente do profissional. Os agendamentos existentes
            serão preservados.
          </p>
          {error && <p role="alert">{error}</p>}
          <div className="form-actions">
            <Button type="button" disabled={busy} onClick={() => setRemoveKey(null)}>
              Voltar
            </Button>
            <Button
              type="button"
              className="primary-action"
              disabled={busy}
              onClick={() =>
                onSave({
                  ...configuration,
                  blocks: configuration.blocks.filter((block) => block.key !== removeKey),
                })
              }
            >
              {busy ? 'Removendo…' : 'Remover bloqueio'}
            </Button>
          </div>
        </Drawer>
      )}
    </>
  );
}
