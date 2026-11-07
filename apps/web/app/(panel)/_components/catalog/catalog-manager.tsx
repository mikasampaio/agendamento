'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../../components/ui/button';
import { isSessionError } from '../../../../lib/api';
import { catalogRequest, type Professional, type Service } from '../../../../lib/catalog';
import { useCatalog } from '../../../../lib/hooks/use-catalog';
import { keys } from '../../../../lib/query-keys';
import { Drawer } from '../../../_components/drawer';
import { EmptyState, ErrorBanner } from '../../../_components/feedback';
import { Icon, PageHeader } from '../../../_components/panel-ui';
import { useSession } from '../user-context';
import { AvailabilityEditor } from './availability-editor';
import { CatalogTable } from './catalog-table';
import { DeactivateDialog } from './deactivate-dialog';
import { EstablishmentEditor } from './establishment-editor';
import { ProfessionalEditor } from './professional-editor';
import { ServiceEditor } from './service-editor';

export function CatalogManager({ view }: { view: string }) {
  const { onSessionExpired } = useSession();
  const queryClient = useQueryClient();
  const catalogQuery = useCatalog();

  const catalog = catalogQuery.data ?? null;
  const loading = catalogQuery.isPending;

  const [availabilityLocked, setAvailabilityLocked] = useState(false);
  const [search, setSearch] = useState('');
  const [situation, setSituation] = useState('all');
  const [descending, setDescending] = useState(false);
  const [deactivate, setDeactivate] = useState<{
    kind: 'services' | 'professionals';
    item: Service | Professional;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [serviceEditor, setServiceEditor] = useState<Service | null | undefined>();
  const [professionalEditor, setProfessionalEditor] = useState<Professional | null | undefined>();
  const [availabilityProfessional, setAvailabilityProfessional] = useState<Professional>();
  const running = useRef(false);

  useEffect(() => {
    if (view !== 'availability' || !catalog) return;

    const { professionals } = catalog;

    setAvailabilityProfessional(
      (current) =>
        professionals.find((p) => p.id === current?.id) ??
        professionals.find((p) => p.active) ??
        professionals[0],
    );
  }, [view, catalog]);

  useEffect(() => {
    if (catalogQuery.error && isSessionError(catalogQuery.error)) {
      onSessionExpired();
    }
  }, [catalogQuery.error, onSessionExpired]);

  function fail(cause: unknown) {
    if (isSessionError(cause)) {
      onSessionExpired();
      return;
    }

    setError(cause instanceof Error ? cause.message : 'Não foi possível concluir.');
  }

  async function save(path: string, body: unknown, method: string) {
    if (running.current) return;

    running.current = true;
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const { futureReservationCount: _count, id: _id, ...input } = body as Record<string, unknown>;

      await catalogRequest(path, input, method);

      setDeactivate(null);
      setServiceEditor(undefined);
      setProfessionalEditor(undefined);
      setMessage('Alteração salva. Atualize o catálogo no app para consultá-la.');

      await queryClient.invalidateQueries({ queryKey: keys.catalog() });
      await queryClient.invalidateQueries({ queryKey: keys.professionals() });
      await queryClient.invalidateQueries({ queryKey: ['agenda'] });
    } catch (cause) {
      fail(cause);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const servicesView = view === 'services';
  const title =
    view === 'settings'
      ? 'Configurações'
      : view === 'availability'
        ? 'Expedientes e bloqueios'
        : servicesView
          ? 'Serviços'
          : 'Profissionais';
  const subtitle =
    view === 'settings'
      ? 'Dados do estabelecimento exibidos no aplicativo e usados na agenda.'
      : view === 'availability'
        ? 'Defina quando cada profissional atende e os períodos indisponíveis.'
        : servicesView
          ? 'Catálogo exibido no aplicativo para novos agendamentos.'
          : 'Quem atende na barbearia e os serviços que cada um realiza.';

  return (
    <div className="catalog-page">
      <PageHeader title={title} subtitle={subtitle}>
        {(view === 'services' || view === 'professionals') && (
          <Button
            type="button"
            className="primary-action"
            disabled={loading || busy}
            onClick={() => (servicesView ? setServiceEditor(null) : setProfessionalEditor(null))}
          >
            <Icon name="plus" />
            {servicesView ? 'Novo serviço' : 'Novo profissional'}
          </Button>
        )}
      </PageHeader>
      <div className="panel-content">
        {loading && <p role="status">Carregando dados…</p>}
        <ErrorBanner
          error={catalogQuery.isError ? (catalogQuery.error?.message ?? error) : error}
          onRetry={catalogQuery.isError ? () => void catalogQuery.refetch() : undefined}
        />
        {message && (
          <p className="success-notice" role="status">
            {message}
          </p>
        )}
        {!loading && catalog && (view === 'services' || view === 'professionals') && (
          <CatalogTable
            services={catalog.services}
            professionals={catalog.professionals}
            servicesView={servicesView}
            title={title}
            search={search}
            onSearchChange={setSearch}
            situation={situation}
            onSituationChange={setSituation}
            descending={descending}
            onToggleSort={() => setDescending(!descending)}
            busy={busy}
            onEdit={(item) => {
              if ('priceCents' in item) setServiceEditor(item as Service);
              else setProfessionalEditor(item as Professional);
            }}
            onAvailability={setAvailabilityProfessional}
            onToggle={(item) => {
              if (item.active)
                setDeactivate({ kind: servicesView ? 'services' : 'professionals', item });
              else
                void save(
                  `${servicesView ? 'services' : 'professionals'}/${item.id}`,
                  { ...item, active: true },
                  'PATCH',
                );
            }}
          />
        )}
        {!loading && catalog && view === 'settings' && (
          <EstablishmentEditor
            establishment={catalog.establishment}
            busy={busy}
            save={(input) => void save('establishment', input, 'PATCH')}
          />
        )}
        {!loading && catalog && view === 'availability' && (
          <>
            <label className="professional-picker">
              Profissional
              <select
                disabled={availabilityLocked}
                value={availabilityProfessional?.id ?? ''}
                onChange={(event) =>
                  setAvailabilityProfessional(
                    catalog.professionals.find(
                      (professional) => professional.id === event.target.value,
                    ),
                  )
                }
              >
                <option value="">Selecione um profissional</option>
                {catalog.professionals.map((professional) => (
                  <option key={professional.id} value={professional.id}>
                    {professional.name}
                    {!professional.active && ' (inativo)'}
                  </option>
                ))}
              </select>
            </label>
            {availabilityProfessional && (
              <AvailabilityEditor
                key={availabilityProfessional.id}
                professional={availabilityProfessional}
                onLocked={setAvailabilityLocked}
                onSessionExpired={onSessionExpired}
                close={() => setAvailabilityProfessional(undefined)}
              />
            )}
            {!availabilityProfessional && (
              <EmptyState
                icon={<Icon name="clock" />}
                title="Selecione um profissional"
                description="Consulte e configure seus expedientes e bloqueios."
              />
            )}
          </>
        )}
      </div>
      {serviceEditor !== undefined && (
        <Drawer
          title={serviceEditor ? 'Editar serviço' : 'Novo serviço'}
          subtitle="Serviços ativos aparecem no aplicativo."
          locked={busy}
          onClose={() => setServiceEditor(undefined)}
        >
          <ErrorBanner error={error} />
          <ServiceEditor
            key={serviceEditor?.id ?? 'new'}
            service={serviceEditor}
            busy={busy}
            cancel={() => setServiceEditor(undefined)}
            save={(input) =>
              void save(
                serviceEditor ? `services/${serviceEditor.id}` : 'services',
                input,
                serviceEditor ? 'PATCH' : 'POST',
              )
            }
          />
        </Drawer>
      )}
      {professionalEditor !== undefined && catalog && (
        <Drawer
          title={professionalEditor ? 'Editar profissional' : 'Novo profissional'}
          subtitle="Aparece no aplicativo quando ativo e com serviços."
          locked={busy}
          onClose={() => setProfessionalEditor(undefined)}
        >
          <ErrorBanner error={error} />
          <ProfessionalEditor
            key={professionalEditor?.id ?? 'new'}
            professional={professionalEditor}
            services={catalog.services}
            busy={busy}
            cancel={() => setProfessionalEditor(undefined)}
            save={(input) =>
              void save(
                professionalEditor ? `professionals/${professionalEditor.id}` : 'professionals',
                input,
                professionalEditor ? 'PATCH' : 'POST',
              )
            }
          />
        </Drawer>
      )}
      {deactivate && (
        <DeactivateDialog
          deactivate={deactivate}
          busy={busy}
          error={error}
          onClose={() => setDeactivate(null)}
          onConfirm={() =>
            void save(
              `${deactivate.kind}/${deactivate.item.id}`,
              { ...deactivate.item, active: false },
              'PATCH',
            )
          }
        />
      )}
      {availabilityProfessional && view === 'professionals' && (
        <Drawer
          title={`Expediente de ${availabilityProfessional.name}`}
          locked={availabilityLocked}
          onClose={() => setAvailabilityProfessional(undefined)}
        >
          <AvailabilityEditor
            key={availabilityProfessional.id}
            professional={availabilityProfessional}
            onLocked={setAvailabilityLocked}
            onSessionExpired={onSessionExpired}
            close={() => setAvailabilityProfessional(undefined)}
          />
        </Drawer>
      )}
    </div>
  );
}
