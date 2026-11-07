'use client';

import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { Switch } from '../../../../components/ui/switch';
import { TabsContent } from '../../../../components/ui/tabs';
import type { AvailabilityConfiguration, TimeInterval } from '../../../../lib/catalog';
import { Icon } from '../../../_components/panel-ui';

let nextKey = 0;
const uiKey = () => `weekly-${nextKey++}`;

const days = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

type EditorConfiguration = {
  weekly: { weekday: number; intervals: (TimeInterval & { key: string })[] }[];
  blocks: (AvailabilityConfiguration['blocks'][number] & { key: string })[];
};

export function WeeklySchedule({
  configuration,
  onUpdateDay,
  dirty,
  saved,
  busy,
  onSave,
  onDiscard,
}: {
  configuration: EditorConfiguration;
  onUpdateDay: (weekday: number, intervals: (TimeInterval & { key: string })[]) => void;
  dirty: boolean;
  saved: EditorConfiguration | null;
  busy: boolean;
  onSave: () => void;
  onDiscard: () => void;
}) {
  const invalidDays = configuration.weekly.filter((day) =>
    day.intervals.some(
      (interval, index) =>
        !interval.start ||
        !interval.end ||
        interval.end <= interval.start ||
        day.intervals.some(
          (other, otherIndex) =>
            index !== otherIndex && interval.start < other.end && other.start < interval.end,
        ),
    ),
  );

  return (
    <TabsContent value="weekly">
      <form
        className="weekly-form"
        data-dirty={dirty}
        onSubmit={(event) => {
          event.preventDefault();
          onSave();
        }}
      >
        <div className="weekly-table">
          <div className="weekly-heading">
            <span>Dia</span>
            <span>Situação</span>
            <span>Intervalos de trabalho</span>
            <span />
          </div>
          <div className="weekly-days">
            {[1, 2, 3, 4, 5, 6, 0]
              .map((weekday) => configuration.weekly.find((day) => day.weekday === weekday))
              .filter((day) => day !== undefined)
              .map((day) => (
                <fieldset className="weekly-day" key={day.weekday} disabled={busy}>
                  <legend className="sr-only">{days[day.weekday]}</legend>
                  <strong>
                    {days[day.weekday]}
                    {day.weekday > 0 && day.weekday < 6 ? '-feira' : ''}
                  </strong>
                  <label className="check switch-field">
                    <Switch
                      aria-label={`Trabalha em ${days[day.weekday]}`}
                      checked={day.intervals.length > 0}
                      onCheckedChange={(checked) =>
                        onUpdateDay(
                          day.weekday,
                          checked ? [{ start: '09:00', end: '18:00', key: uiKey() }] : [],
                        )
                      }
                    />
                    {day.intervals.length ? 'Trabalha' : 'Não trabalha'}
                  </label>
                  <div className="weekly-intervals">
                    {!day.intervals.length && (
                      <p>Folga — nenhum horário disponível neste dia.</p>
                    )}
                    {day.intervals.map((interval, index) => (
                      <div className="weekly-interval" key={interval.key}>
                        <label>
                          <span className="sr-only">
                            Início do intervalo {index + 1} de {days[day.weekday]}
                          </span>
                          <Input
                            type="time"
                            step="900"
                            required
                            value={interval.start}
                            aria-invalid={invalidDays.includes(day)}
                            onChange={(event) =>
                              onUpdateDay(
                                day.weekday,
                                day.intervals.map((item) =>
                                  item.key === interval.key
                                    ? { ...item, start: event.target.value }
                                    : item,
                                ),
                              )
                            }
                          />
                        </label>
                        <span>até</span>
                        <label>
                          <span className="sr-only">
                            Fim do intervalo {index + 1} de {days[day.weekday]}
                          </span>
                          <Input
                            type="time"
                            step="900"
                            required
                            value={interval.end}
                            aria-invalid={invalidDays.includes(day)}
                            onChange={(event) =>
                              onUpdateDay(
                                day.weekday,
                                day.intervals.map((item) =>
                                  item.key === interval.key
                                    ? { ...item, end: event.target.value }
                                    : item,
                                ),
                              )
                            }
                          />
                        </label>
                        <Button
                          type="button"
                          className="danger-action"
                          aria-label={`Remover intervalo ${index + 1} de ${days[day.weekday]}`}
                          onClick={() =>
                            onUpdateDay(
                              day.weekday,
                              day.intervals.filter((item) => item.key !== interval.key),
                            )
                          }
                        >
                          <Icon name="trash" />
                          Remover
                        </Button>
                      </div>
                    ))}
                    {invalidDays.includes(day) && (
                      <p role="alert">
                        O término deve ser posterior ao início e os intervalos não podem se
                        sobrepor.
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    className="text-action inline-icon"
                    onClick={() =>
                      onUpdateDay(day.weekday, [
                        ...day.intervals,
                        { start: '09:00', end: '18:00', key: uiKey() },
                      ])
                    }
                  >
                    <Icon name="add-blue" />
                    Adicionar intervalo
                  </Button>
                </fieldset>
              ))}
          </div>
        </div>
        <div className="save-bar">
          <span>
            {dirty
              ? 'Alterações não salvas — salve ou descarte antes de trocar de profissional ou aba.'
              : 'Nenhuma alteração pendente'}
          </span>
          <div>
            <Button
              type="button"
              disabled={busy || !dirty}
              onClick={() => {
                if (saved) onDiscard();
              }}
            >
              Descartar alterações
            </Button>
            <Button
              className="primary-action"
              type="submit"
              disabled={busy || !dirty || invalidDays.length > 0}
            >
              {busy ? 'Salvando…' : 'Salvar expediente'}
            </Button>
          </div>
        </div>
      </form>
    </TabsContent>
  );
}
