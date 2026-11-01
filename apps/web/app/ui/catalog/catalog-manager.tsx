'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { isSessionError } from '../../../lib/api';
import {
  catalogRequest,
  type Establishment,
  money,
  type Professional,
  type Service,
} from '../../../lib/catalog';
import { AvailabilityEditor } from './availability-editor';
import { EstablishmentEditor } from './establishment-editor';
import { ProfessionalEditor } from './professional-editor';
import { ServiceEditor } from './service-editor';

type Catalog = { establishment: Establishment; services: Service[]; professionals: Professional[] };

export function CatalogManager({ onSessionExpired }: { onSessionExpired: () => void }) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [serviceEditor, setServiceEditor] = useState<Service | null | undefined>();
  const [professionalEditor, setProfessionalEditor] = useState<Professional | null | undefined>();
  const [availabilityProfessional, setAvailabilityProfessional] = useState<Professional>();
  const mounted = useRef(true);
  const running = useRef(false);

  const fail = useCallback(
    (cause: unknown) => {
      if (!mounted.current) return;

      if (isSessionError(cause)) {
        setCatalog(null);
        onSessionExpired();

        return;
      }

      setError(cause instanceof Error ? cause.message : 'Não foi possível concluir.');
    },
    [onSessionExpired],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [establishment, services, professionals] = await Promise.all([
        catalogRequest<Establishment>('establishment'),
        catalogRequest<Service[]>('services'),
        catalogRequest<Professional[]>('professionals'),
      ]);

      if (mounted.current) setCatalog({ establishment, services, professionals });
    } catch (cause) {
      fail(cause);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [fail]);

  useEffect(() => {
    mounted.current = true;
    void load();

    return () => {
      mounted.current = false;
    };
  }, [load]);

  async function save(path: string, body: unknown, method: string) {
    if (running.current) return;

    running.current = true;
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const { futureReservationCount: _count, ...input } = body as Record<string, unknown>;

      await catalogRequest(path, input, method);

      if (!mounted.current) return;

      setServiceEditor(undefined);
      setProfessionalEditor(undefined);
      setMessage('Alteração salva. Atualize o catálogo no app para consultá-la.');
      await load();
    } catch (cause) {
      fail(cause);
    } finally {
      running.current = false;

      if (mounted.current) setBusy(false);
    }
  }

  return (
    <div className="catalog">
      <h2>Catálogo e equipe</h2>
      <p>
        Desativar preserva os registros. Somente serviços e profissionais ativos e habilitados
        aparecem nas seleções. Reservas futuras não são canceladas automaticamente. Consulte os
        avisos e a lista de atenção na agenda após uma desativação.
      </p>
      <button type="button" disabled={loading || busy} onClick={() => void load()}>
        Atualizar catálogo
      </button>
      {loading && <p role="status">Carregando catálogo…</p>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {catalog && (
        <>
          <section aria-labelledby="services-title">
            <h2 id="services-title">Serviços</h2>
            <button type="button" disabled={busy} onClick={() => setServiceEditor(null)}>
              Novo serviço
            </button>
            {!catalog.services.length && <p>Nenhum serviço cadastrado.</p>}
            <ul>
              {catalog.services.map(({ id, ...service }) => (
                <li key={id}>
                  <strong>{service.name}</strong> — {money(service.priceCents)} ·{' '}
                  {service.durationMinutes} min · {service.active ? 'Ativo' : 'Inativo'}
                  <p>{service.description}</p>
                  <p>{service.futureReservationCount ?? 0} reserva(s) futura(s) preservada(s).</p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setServiceEditor({ id, ...service })}
                  >
                    Editar {service.name}
                  </button>
                  {service.active && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void save(`services/${id}`, { ...service, active: false }, 'PATCH')
                      }
                    >
                      Desativar {service.name}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {serviceEditor !== undefined && (
              <ServiceEditor
                key={serviceEditor?.id ?? 'new'}
                service={serviceEditor}
                busy={busy}
                cancel={() => setServiceEditor(undefined)}
                save={(data) =>
                  void save(
                    serviceEditor ? `services/${serviceEditor.id}` : 'services',
                    data,
                    serviceEditor ? 'PATCH' : 'POST',
                  )
                }
              />
            )}
          </section>
          <section aria-labelledby="professionals-title">
            <h2 id="professionals-title">Profissionais</h2>
            <button type="button" disabled={busy} onClick={() => setProfessionalEditor(null)}>
              Novo profissional
            </button>
            {!catalog.professionals.length && <p>Nenhum profissional cadastrado.</p>}
            <ul>
              {catalog.professionals.map(({ id, ...professional }) => (
                <li key={id}>
                  <strong>{professional.name}</strong> · {professional.active ? 'Ativo' : 'Inativo'}
                  <p>{professional.bio}</p>
                  <p>
                    {professional.futureReservationCount ?? 0} reserva(s) futura(s) preservada(s).
                  </p>
                  <p>
                    Serviços:{' '}
                    {catalog.services
                      .filter((service) => professional.serviceIds.includes(service.id))
                      .map((service) => `${service.name}${service.active ? '' : ' (inativo)'}`)
                      .join(', ') || 'Nenhum'}
                  </p>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setProfessionalEditor({ id, ...professional })}
                  >
                    Editar {professional.name}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setAvailabilityProfessional({ id, ...professional })}
                  >
                    Configurar expediente de {professional.name}
                  </button>
                  {professional.active && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void save(
                          `professionals/${id}`,
                          { ...professional, active: false },
                          'PATCH',
                        )
                      }
                    >
                      Desativar {professional.name}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            {professionalEditor !== undefined && (
              <ProfessionalEditor
                key={professionalEditor?.id ?? 'new'}
                professional={professionalEditor}
                services={catalog.services}
                busy={busy}
                cancel={() => setProfessionalEditor(undefined)}
                save={(data) =>
                  void save(
                    professionalEditor ? `professionals/${professionalEditor.id}` : 'professionals',
                    data,
                    professionalEditor ? 'PATCH' : 'POST',
                  )
                }
              />
            )}
            {availabilityProfessional && (
              <AvailabilityEditor
                key={availabilityProfessional.id}
                professional={availabilityProfessional}
                close={() => setAvailabilityProfessional(undefined)}
                onSessionExpired={onSessionExpired}
              />
            )}
          </section>
          <section aria-labelledby="establishment-title">
            <h2 id="establishment-title">Estabelecimento</h2>
            <EstablishmentEditor
              key={JSON.stringify(catalog.establishment)}
              establishment={catalog.establishment}
              busy={busy}
              save={(data) => void save('establishment', data, 'PATCH')}
            />
          </section>
        </>
      )}
    </div>
  );
}
