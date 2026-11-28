'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CalendarRange, Clock, type LucideIcon, RefreshCcw } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { Button } from '../../../../components/ui/button';
import { isSessionError } from '../../../../lib/api';
import type { Establishment } from '../../../../lib/catalog';
import { useCatalog } from '../../../../lib/hooks/use-catalog';
import { useUpdateEstablishment } from '../../../../lib/hooks/use-catalog-mutations';
import { cn } from '../../../../lib/utils';
import { ErrorBanner } from '../../../_components/feedback';
import { PageHeader } from '../../../_components/panel-ui';
import {
  AddressFields,
  ContactFields,
  toEstablishmentInput,
  type UnitFormValues,
  unitFormSchema,
  unitFormValues,
} from '../../_components/unit-fields';
import { useSession } from '../../_components/user-context';

const policies: { icon: LucideIcon; title: string; description: string }[] = [
  { icon: Clock, title: 'Antecedência mínima', description: '1 hora antes do horário' },
  { icon: CalendarRange, title: 'Janela de reservas', description: 'Até 30 dias à frente' },
  {
    icon: RefreshCcw,
    title: 'Cancelar ou reagendar pelo cliente',
    description: 'Até 2 horas antes do horário',
  },
];

export function Settings() {
  const catalog = useCatalog();

  return (
    <div className="min-h-[calc(100dvh-48px)] bg-muted text-base leading-6">
      <PageHeader
        title="Configurações"
        subtitle="Dados da unidade selecionada, exibidos no aplicativo e usados na agenda."
      />
      <div className="panel-content">
        {catalog.isPending && (
          <p role="status" className="text-muted-foreground">
            Carregando dados do estabelecimento…
          </p>
        )}

        {catalog.isError && (
          <ErrorBanner
            error={catalog.error.message || 'Não foi possível carregar as configurações.'}
            onRetry={() => void catalog.refetch()}
          />
        )}

        {catalog.data && <SettingsForm establishment={catalog.data.establishment} />}
      </div>
    </div>
  );
}

function SettingsForm({ establishment }: { establishment: Establishment }) {
  const { onSessionExpired } = useSession();
  const updateEstablishment = useUpdateEstablishment();

  const form = useForm<UnitFormValues>({
    resolver: zodResolver(unitFormSchema),
    defaultValues: unitFormValues(establishment),
  });
  const {
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting },
  } = form;

  async function save(values: UnitFormValues) {
    try {
      const updated = await updateEstablishment.mutateAsync(toEstablishmentInput(values));

      reset(unitFormValues(updated));
      toast.success('Configurações salvas.', {
        description: 'Atualize o catálogo no app para ver a mudança.',
      });
    } catch (cause) {
      if (isSessionError(cause)) {
        onSessionExpired();
        return;
      }

      setError('root', {
        message:
          cause instanceof Error ? cause.message : 'Não foi possível salvar as configurações.',
      });

      throw cause;
    }
  }

  const legacyAddress = establishment.postalCode === null;

  return (
    <div className="grid gap-4">
      {errors.root && (
        <p className="error-notice" role="alert">
          {errors.root.message}
        </p>
      )}

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <form
          className="divide-y overflow-hidden rounded-xl border bg-white shadow-xs"
          noValidate
          onSubmit={(event) => void handleSubmit(save)(event).catch(() => undefined)}
        >
          <fieldset disabled={isSubmitting} className="min-w-0 divide-y">
            <Section
              title="Estabelecimento"
              description="Nome e contato exibidos para os clientes no aplicativo."
            >
              <ContactFields form={form} disabled={isSubmitting} />
            </Section>

            <Section title="Endereço" description="Ajude o cliente a chegar à barbearia.">
              {legacyAddress && (
                <p className="rounded-xl border border-dashed bg-muted px-4 py-3 text-sm text-muted-foreground">
                  Endereço atual salvo como texto livre:{' '}
                  <strong className="text-foreground">{establishment.address}</strong>. Informe o
                  CEP para cadastrá-lo nos campos separados.
                </p>
              )}

              <AddressFields form={form} disabled={isSubmitting} />
            </Section>
          </fieldset>

          <div className="flex flex-col gap-4 bg-[#fafbfc] px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
            <span
              className={cn(
                'text-sm',
                isDirty ? 'font-semibold text-foreground' : 'text-muted-foreground',
              )}
            >
              {isDirty ? 'Alterações não salvas' : 'Nenhuma alteração pendente'}
            </span>

            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="outline"
                className="min-h-12! flex-1 rounded-full! text-base! md:flex-none"
                disabled={isSubmitting || !isDirty}
                onClick={() => reset(unitFormValues(establishment))}
              >
                Descartar
              </Button>
              <Button
                type="submit"
                className="primary-action min-h-12! flex-1 rounded-full! text-base! md:flex-none"
                disabled={isSubmitting || !isDirty}
              >
                {isSubmitting ? 'Salvando…' : 'Salvar alterações'}
              </Button>
            </div>
          </div>
        </form>

        <aside
          className="rounded-xl border bg-white p-5 shadow-xs md:p-6"
          aria-labelledby="policies-title"
        >
          <h2 id="policies-title" className="text-lg leading-7 font-semibold">
            Políticas de agendamento
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Regras fixas da primeira versão, aplicadas às reservas feitas pelo aplicativo.
          </p>

          <dl className="mt-5 grid divide-y border-y">
            {policies.map(({ icon: PolicyIcon, title, description }) => (
              <div key={title} className="flex gap-4 py-4">
                <span
                  className="grid size-9 flex-none place-items-center rounded-full bg-muted"
                  aria-hidden="true"
                >
                  <PolicyIcon className="size-4 text-muted-foreground" />
                </span>
                <div>
                  <dt className="text-sm text-muted-foreground">{title}</dt>
                  <dd className="font-semibold">{description}</dd>
                </div>
              </div>
            ))}
          </dl>

          <p className="mt-4 text-sm text-muted-foreground">
            Ajustes nas políticas não estão disponíveis nesta versão.
          </p>
        </aside>
      </div>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  const id = useId();

  return (
    <section className="grid gap-6 px-5 py-6 md:px-6" aria-labelledby={id}>
      <header>
        <h2 id={id} className="text-lg leading-7 font-semibold">
          {title}
        </h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </header>

      {children}
    </section>
  );
}
