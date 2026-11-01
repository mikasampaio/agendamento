'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, isSessionError } from '../../../lib/api';
import {
  type AvailabilityConfiguration,
  availabilityRequest,
  type Professional,
  type TimeInterval,
} from '../../../lib/catalog';

const days = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
let nextKey = 0;
const uiKey = () => `availability-${nextKey++}`;
type EditorConfiguration = {
  weekly: { weekday: number; intervals: (TimeInterval & { key: string })[] }[];
  blocks: (AvailabilityConfiguration['blocks'][number] & { key: string })[];
};
const editable = (configuration: AvailabilityConfiguration): EditorConfiguration => ({
  weekly: configuration.weekly.map((day) => ({
    ...day,
    intervals: day.intervals.map((interval) => ({ ...interval, key: uiKey() })),
  })),
  blocks: configuration.blocks.map((block) => ({ ...block, key: uiKey() })),
});
const empty = (): EditorConfiguration => ({
  weekly: days.map((_, weekday) => ({ weekday, intervals: [] })),
  blocks: [],
});

export function AvailabilityEditor({
  professional,
  close,
  onSessionExpired,
}: {
  professional: Professional;
  close: () => void;
  onSessionExpired: () => void;
}) {
  const [configuration, setConfiguration] = useState<EditorConfiguration>(empty);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const generation = useRef(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const version = ++generation.current;
    setLoading(true);
    setLoaded(false);
    setError('');

    try {
      const result = await availabilityRequest<AvailabilityConfiguration>(professional.id);
      if (version === generation.current) {
        setConfiguration(editable(result));
        setLoaded(true);
      }
    } catch (cause) {
      if (version !== generation.current) return;
      if (isSessionError(cause)) onSessionExpired();
      else setError(cause instanceof Error ? cause.message : 'Não foi possível carregar.');
    } finally {
      if (version === generation.current) setLoading(false);
    }
  }, [professional.id, onSessionExpired]);

  useEffect(() => {
    void load();

    return () => {
      generation.current++;
    };
  }, [load]);

  function updateDay(weekday: number, intervals: (TimeInterval & { key: string })[]) {
    setConfiguration((current) => ({
      ...current,
      weekly: current.weekly.map((day) => (day.weekday === weekday ? { ...day, intervals } : day)),
    }));
  }

  async function save() {
    if (busy || !loaded) return;

    setBusy(true);
    setError('');
    setMessage('');

    try {
      const body: AvailabilityConfiguration = {
        weekly: configuration.weekly.map((day) => ({
          weekday: day.weekday,
          intervals: day.intervals.map(({ start, end }) => ({ start, end })),
        })),
        blocks: configuration.blocks.map(({ date, start, end, reason }) => ({
          date,
          start,
          end,
          reason,
        })),
      };
      const result = await availabilityRequest<AvailabilityConfiguration>(
        professional.id,
        body,
        'PUT',
      );

      setConfiguration(editable(result));
      setMessage('Expediente e bloqueios salvos.');
    } catch (cause) {
      if (isSessionError(cause)) {
        onSessionExpired();
      } else if (cause instanceof ApiError && cause.status === 409) {
        const details = cause.details as { conflicts?: unknown[] } | undefined;
        setError(`${cause.message} ${details?.conflicts?.length ?? 0} conflito(s) encontrado(s).`);
      } else {
        setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="availability-title" className="availability-editor">
      <h3 id="availability-title">Expediente de {professional.name}</h3>
      <p>Intervalos separados permitem representar almoço. O fim é exclusivo.</p>
      {loading && <p role="status">Carregando disponibilidade…</p>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {!loading && !loaded && (
        <button type="button" onClick={() => void load()}>
          Tentar carregar expediente novamente
        </button>
      )}
      {!loading && !loaded && (
        <button type="button" onClick={close}>
          Fechar expediente
        </button>
      )}
      {!loading && loaded && (
        <>
          {configuration.weekly.map((day) => (
            <fieldset key={day.weekday} disabled={busy}>
              <legend>{days[day.weekday]}</legend>
              {!day.intervals.length && <p>Sem expediente.</p>}
              {day.intervals.map((interval, index) => (
                <div className="time-row" key={interval.key}>
                  <label>
                    Início
                    <input
                      type="time"
                      step="900"
                      value={interval.start}
                      onChange={(event) =>
                        updateDay(
                          day.weekday,
                          day.intervals.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, start: event.target.value } : item,
                          ),
                        )
                      }
                    />
                  </label>
                  <label>
                    Fim
                    <input
                      type="time"
                      step="900"
                      value={interval.end}
                      onChange={(event) =>
                        updateDay(
                          day.weekday,
                          day.intervals.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, end: event.target.value } : item,
                          ),
                        )
                      }
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      updateDay(
                        day.weekday,
                        day.intervals.filter((_, itemIndex) => itemIndex !== index),
                      )
                    }
                  >
                    Remover intervalo
                  </button>
                </div>
              ))}
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  updateDay(day.weekday, [
                    ...day.intervals,
                    { start: '09:00', end: '18:00', key: uiKey() },
                  ])
                }
              >
                Adicionar intervalo
              </button>
            </fieldset>
          ))}

          <fieldset>
            <legend>Bloqueios excepcionais</legend>
            {!configuration.blocks.length && <p>Nenhum bloqueio cadastrado.</p>}
            {configuration.blocks.map((block, index) => (
              <div className="block-row" key={block.key}>
                <label>
                  Data
                  <input
                    type="date"
                    value={block.date}
                    onChange={(event) =>
                      setConfiguration((current) => ({
                        ...current,
                        blocks: current.blocks.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, date: event.target.value } : item,
                        ),
                      }))
                    }
                  />
                </label>
                {(['start', 'end'] as const).map((field) => (
                  <label key={field}>
                    {field === 'start' ? 'Início' : 'Fim'}
                    <input
                      type="time"
                      step="900"
                      value={block[field]}
                      onChange={(event) =>
                        setConfiguration((current) => ({
                          ...current,
                          blocks: current.blocks.map((item, itemIndex) =>
                            itemIndex === index ? { ...item, [field]: event.target.value } : item,
                          ),
                        }))
                      }
                    />
                  </label>
                ))}
                <label>
                  Motivo
                  <input
                    maxLength={200}
                    value={block.reason}
                    onChange={(event) =>
                      setConfiguration((current) => ({
                        ...current,
                        blocks: current.blocks.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, reason: event.target.value } : item,
                        ),
                      }))
                    }
                  />
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    setConfiguration((current) => ({
                      ...current,
                      blocks: current.blocks.filter((_, itemIndex) => itemIndex !== index),
                    }))
                  }
                >
                  Remover bloqueio
                </button>
              </div>
            ))}
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                setConfiguration((current) => ({
                  ...current,
                  blocks: [
                    ...current.blocks,
                    { date: '', start: '09:00', end: '18:00', reason: '', key: uiKey() },
                  ],
                }))
              }
            >
              Adicionar bloqueio
            </button>
          </fieldset>
          <button type="button" disabled={busy} onClick={() => void save()}>
            {busy ? 'Salvando…' : 'Salvar disponibilidade'}
          </button>
          <button type="button" disabled={busy} onClick={close}>
            Fechar
          </button>
        </>
      )}
    </section>
  );
}
