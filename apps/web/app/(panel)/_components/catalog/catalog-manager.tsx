'use client';

import { Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '../../../../components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../../../components/ui/tabs';
import { isSessionError } from '../../../../lib/api';
import type { Professional, Service } from '../../../../lib/catalog';
import { useCatalog } from '../../../../lib/hooks/use-catalog';
import { type CatalogWrite, useCatalogWrite } from '../../../../lib/hooks/use-catalog-mutations';
import { usePolicy } from '../../../../lib/hooks/use-policy';
import { useUnitState } from '../../../../lib/unit-context';
import { withUnit } from '../../../../lib/units';
import { ErrorBanner } from '../../../_components/feedback';
import { PanelDialog } from '../../../_components/panel-dialog';
import { PageHeader } from '../../../_components/panel-ui';
import { useSession } from '../user-context';
import { AvailabilityEditor } from './availability-editor';
import { CatalogTable } from './catalog-table';
import { DeactivateDialog } from './deactivate-dialog';
import { ProfessionalEditor } from './professional-editor';
import { ServiceEditor } from './service-editor';
import { ServicePromotions } from './service-promotions';
import { TransferDialog } from './transfer-dialog';

const modalTab =
  'h-12 flex-none rounded-none px-1 text-base font-medium text-muted-foreground shadow-none after:hidden hover:text-foreground data-[state=active]:text-foreground data-[state=active]:shadow-[inset_0_-2px_0_var(--color-primary)]';

export function CatalogManager({ view }: { view: string }) {
  const { onSessionExpired } = useSession();
  const catalogQuery = useCatalog();
  const policy = usePolicy();
  const { unit, units } = useUnitState();
  const [transferProfessional, setTransferProfessional] = useState<Professional>();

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
  const [serviceEditor, setServiceEditor] = useState<Service | null | undefined>();
  const [serviceTab, setServiceTab] = useState<'details' | 'promotions'>('details');
  const [professionalEditor, setProfessionalEditor] = useState<Professional | null | undefined>();
  const [availabilityProfessional, setAvailabilityProfessional] = useState<Professional>();

  const write = useCatalogWrite();
  const busy = write.isPending;
  const error =
    write.isError && !isSessionError(write.error)
      ? write.error instanceof Error
        ? write.error.message
        : 'Não foi possível concluir.'
      : '';
  useEffect(() => {
    if (catalogQuery.error && isSessionError(catalogQuery.error)) {
      onSessionExpired();
    }
  }, [catalogQuery.error, onSessionExpired]);

  function save(path: string, body: unknown, method: CatalogWrite['method'], keepService = false) {
    if (write.isPending) return;

    const {
      futureReservationCount: _count,
      id: _id,
      promotions: _promotions,
      // A unidade vem na resposta, mas não é editável pelo corpo (DTO estrito).
      unitId: _unitId,
      ...input
    } = body as Record<string, unknown>;

    write.mutate(
      { path, body: input, method },
      {
        onSuccess: (created) => {
          toast.success('Alteração salva.', {
            description: 'Atualize o catálogo no app para ver a mudança.',
          });
          setDeactivate(null);
          setProfessionalEditor(undefined);

          // Serviço recém-criado: mantém o modal aberto na aba de promoções, para adicioná-las na hora.
          if (keepService) {
            setServiceEditor(created as Service);
            setServiceTab('promotions');
          } else setServiceEditor(undefined);
        },
        onError: (cause) => {
          if (isSessionError(cause)) onSessionExpired();
          else toast.error(cause instanceof Error ? cause.message : 'Não foi possível concluir.');
        },
      },
    );
  }

  const servicesView = view === 'services';

  function openCreate() {
    write.reset();

    if (servicesView) {
      setServiceTab('details');
      setServiceEditor(null);
    } else setProfessionalEditor(null);
  }
  // Dados atualizados do serviço em edição (promoções mudam sem fechar o modal).
  const currentService =
    serviceEditor && catalog?.services.find((service) => service.id === serviceEditor.id);

  const serviceForm = serviceEditor !== undefined && (
    <ServiceEditor
      key={serviceEditor?.id ?? 'new'}
      service={serviceEditor}
      categories={catalog?.categories ?? []}
      busy={busy}
      cancel={() => setServiceEditor(undefined)}
      save={(input) =>
        void save(
          serviceEditor ? `services/${serviceEditor.id}` : withUnit('services', unit?.id ?? 0),
          input,
          serviceEditor ? 'PATCH' : 'POST',
          // Na criação, mantém o modal aberto para adicionar promoções ao novo serviço.
          !serviceEditor,
        )
      }
    />
  );

  const title = servicesView ? 'Serviços' : 'Profissionais';
  const subtitle = servicesView
    ? 'Catálogo exibido no aplicativo para novos agendamentos.'
    : 'Quem atende na barbearia e os serviços que cada um realiza.';

  return (
    <div className="min-h-[calc(100dvh-48px)] bg-muted text-base leading-6">
      <PageHeader title={title} subtitle={subtitle}>
        <Button
          type="button"
          className="primary-action min-h-12! text-base!"
          disabled={loading || busy}
          onClick={openCreate}
        >
          <Plus className="size-5" aria-hidden="true" />
          {servicesView ? 'Novo serviço' : 'Novo profissional'}
        </Button>
      </PageHeader>
      <div className="panel-content grid gap-4">
        {loading && (
          <p role="status" className="text-muted-foreground">
            Carregando dados…
          </p>
        )}
        <ErrorBanner
          error={catalogQuery.isError ? (catalogQuery.error?.message ?? error) : error}
          onRetry={catalogQuery.isError ? () => void catalogQuery.refetch() : undefined}
        />
        {!loading && catalog && (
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
              write.reset();

              if ('priceCents' in item) {
                setServiceTab('details');
                setServiceEditor(item as Service);
              } else setProfessionalEditor(item as Professional);
            }}
            onPromotion={(service) => {
              write.reset();
              setServiceTab('promotions');
              setServiceEditor(service);
            }}
            onCreate={openCreate}
            today={policy.data?.today ?? ''}
            onAvailability={setAvailabilityProfessional}
            onTransfer={units.length > 1 ? setTransferProfessional : undefined}
            onToggle={(item) => {
              write.reset();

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
      </div>
      {serviceEditor !== undefined && (
        <PanelDialog
          title={serviceEditor ? 'Editar serviço' : 'Novo serviço'}
          subtitle="Serviços ativos aparecem no aplicativo."
          locked={busy}
          onClose={() => setServiceEditor(undefined)}
        >
          <ErrorBanner error={error} />
          {serviceEditor && currentService ? (
            <Tabs
              value={serviceTab}
              onValueChange={(value) => setServiceTab(value as 'details' | 'promotions')}
              className="gap-6"
            >
              <TabsList variant="line" className="h-12 w-full justify-start gap-6 border-b p-0">
                <TabsTrigger value="details" className={modalTab}>
                  Dados do serviço
                </TabsTrigger>
                <TabsTrigger value="promotions" className={modalTab}>
                  Promoções ({currentService.promotions?.length ?? 0})
                </TabsTrigger>
              </TabsList>

              {/* forceMount: trocar de aba não descarta rascunhos de nenhum dos dois formulários. */}
              <TabsContent value="details" forceMount className="data-[state=inactive]:hidden">
                {serviceForm}
              </TabsContent>
              <TabsContent value="promotions" forceMount className="data-[state=inactive]:hidden">
                <ServicePromotions service={currentService} today={policy.data?.today ?? ''} />
              </TabsContent>
            </Tabs>
          ) : (
            serviceForm
          )}
        </PanelDialog>
      )}
      {professionalEditor !== undefined && catalog && (
        <PanelDialog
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
                professionalEditor
                  ? `professionals/${professionalEditor.id}`
                  : withUnit('professionals', unit?.id ?? 0),
                input,
                professionalEditor ? 'PATCH' : 'POST',
              )
            }
          />
        </PanelDialog>
      )}
      {transferProfessional && unit && (
        <TransferDialog
          professional={transferProfessional}
          currentUnitId={unit.id}
          units={units}
          onClose={() => setTransferProfessional(undefined)}
        />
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
        <PanelDialog
          wide
          title={`Expediente de ${availabilityProfessional.name}`}
          subtitle="Horários semanais e bloqueios, no fuso da barbearia."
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
        </PanelDialog>
      )}
    </div>
  );
}
