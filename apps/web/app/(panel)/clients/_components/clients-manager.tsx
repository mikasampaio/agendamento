'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { TextareaField, TextField } from '../../../../components/form/form-field';
import { Pagination } from '../../../../components/pagination';
import { AlertDialogFooter } from '../../../../components/ui/alert-dialog';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { isSessionError } from '../../../../lib/api';
import type { ClientRow, NewClient } from '../../../../lib/clients';
import { useClients, useCreateClient, useSetClientActive } from '../../../../lib/hooks/use-clients';
import { formatPhone } from '../../../../lib/phone';
import { ErrorBanner } from '../../../_components/feedback';
import { PanelDialog } from '../../../_components/panel-dialog';
import { ActiveBadge, PageHeader } from '../../../_components/panel-ui';
import { useSession } from '../../_components/user-context';
import { ClientActions } from './client-actions';
import { ClientPanel, type ClientPanelMode } from './client-panel';

const clientSchema = z.object({
  name: z.string().trim().min(2, 'Informe pelo menos 2 caracteres.').max(100),
  email: z.string().trim().email('E-mail inválido.').max(254),
  phone: z
    .string()
    .trim()
    .min(8, 'Telefone inválido.')
    .max(25)
    .regex(/^\+?[0-9 ()-]+$/, 'Telefone inválido.')
    .refine((value) => {
      const digits = value.replace(/\D/g, '').length;
      return digits >= 8 && digits <= 15;
    }, 'Telefone inválido.'),
  birthDate: z.string(),
  notes: z.string().max(2000),
});

type ClientValues = z.infer<typeof clientSchema>;

const PANEL_TITLE: Record<ClientPanelMode, string> = {
  edit: 'Editar cliente',
  payments: 'Pagamentos',
  history: 'Histórico de atendimentos',
};

export function ClientsManager() {
  const { onSessionExpired } = useSession();

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [panel, setPanel] = useState<{ client: ClientRow; mode: ClientPanelMode } | null>(null);
  const [panelBusy, setPanelBusy] = useState(false);
  const [deactivating, setDeactivating] = useState<ClientRow | null>(null);

  const query = useClients(search, page);
  const create = useCreateClient();
  const setActive = useSetClientActive();
  const busy = create.isPending;
  const toggling = setActive.isPending;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ClientValues>({
    resolver: zodResolver(clientSchema),
    defaultValues: { name: '', email: '', phone: '', birthDate: '', notes: '' },
  });

  useEffect(() => {
    if (query.error && isSessionError(query.error)) onSessionExpired();
  }, [query.error, onSessionExpired]);

  const clients = query.data?.clients ?? [];

  function submit(values: ClientValues) {
    if (busy) return;

    const body: NewClient = {
      name: values.name,
      email: values.email,
      phone: values.phone,
      ...(values.birthDate ? { birthDate: values.birthDate } : {}),
      ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
    };

    create.mutate(body, {
      onSuccess: () => {
        toast.success('Cliente cadastrado.');
        reset({ name: '', email: '', phone: '', birthDate: '', notes: '' });
        setCreating(false);
      },
      onError: (cause) => {
        if (isSessionError(cause)) onSessionExpired();
        else toast.error(cause instanceof Error ? cause.message : 'Não foi possível cadastrar.');
      },
    });
  }

  function setClientActive(client: ClientRow, active: boolean, after?: () => void) {
    setActive.mutate(
      { id: client.id, active },
      {
        onSuccess: () => {
          toast.success(active ? 'Cliente reativado.' : 'Cliente desativado.');
          after?.();
        },
        onError: (cause) => {
          if (isSessionError(cause)) onSessionExpired();
          else toast.error(cause instanceof Error ? cause.message : 'Não foi possível concluir.');
        },
      },
    );
  }

  return (
    <div className="min-h-[calc(100dvh-48px)] bg-muted text-base leading-6">
      <PageHeader title="Clientes" subtitle="Contas de clientes da rede.">
        <Button
          type="button"
          className="primary-action min-h-12! text-base!"
          onClick={() => {
            create.reset();
            reset({ name: '', email: '', phone: '', birthDate: '', notes: '' });
            setCreating(true);
          }}
        >
          <Plus className="size-5" aria-hidden="true" />
          Novo cliente
        </Button>
      </PageHeader>

      <div className="panel-content grid gap-4">
        <div className="relative max-w-sm">
          <Search
            className="-translate-y-1/2 pointer-events-none absolute top-1/2 left-3 size-4 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            placeholder="Buscar por nome, telefone ou e-mail"
            aria-label="Buscar clientes"
            className="bg-white! pl-9!"
          />
        </div>

        <ErrorBanner
          error={query.isError ? (query.error?.message ?? '') : ''}
          onRetry={query.isError ? () => void query.refetch() : undefined}
        />

        {query.isPending && (
          <p role="status" className="text-muted-foreground">
            Carregando clientes…
          </p>
        )}

        {!query.isPending && !clients.length && (
          <p role="status" className="text-muted-foreground">
            {search ? 'Nenhum cliente encontrado.' : 'Nenhum cliente cadastrado.'}
          </p>
        )}

        {!!clients.length && (
          <div className="overflow-hidden rounded-xl border bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] border-collapse text-left">
                <caption className="sr-only">Clientes da rede</caption>
                <thead className="bg-[#faf8f3] text-sm text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Nome
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Telefone
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      E-mail
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Situação
                    </th>
                    <th scope="col" className="w-16 px-5 py-3">
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {clients.map((client) => (
                    <tr
                      key={client.id}
                      className={
                        client.active
                          ? 'transition hover:bg-[#faf8f3]'
                          : 'bg-muted/30 opacity-60 transition hover:opacity-100'
                      }
                    >
                      <td className="px-5 py-4 font-semibold">{client.name}</td>
                      <td className="px-5 py-4">{formatPhone(client.phone)}</td>
                      <td className="px-5 py-4 text-muted-foreground">{client.email}</td>
                      <td className="px-5 py-4">
                        <ActiveBadge active={client.active} />
                      </td>
                      <td className="px-5 py-4 text-right">
                        <ClientActions
                          name={client.name}
                          active={client.active}
                          busy={toggling}
                          onEdit={() => setPanel({ client, mode: 'edit' })}
                          onPayments={() => setPanel({ client, mode: 'payments' })}
                          onHistory={() => setPanel({ client, mode: 'history' })}
                          onToggle={() =>
                            client.active ? setDeactivating(client) : setClientActive(client, true)
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {query.data && (
          <Pagination
            page={query.data.page}
            pageSize={query.data.pageSize}
            total={query.data.total}
            label="clientes"
            onPage={setPage}
          />
        )}
      </div>

      {creating && (
        <PanelDialog title="Novo cliente" locked={busy} onClose={() => setCreating(false)}>
          <form
            noValidate
            data-dirty={isDirty}
            className="grid gap-6 text-base leading-6"
            onSubmit={(event) => void handleSubmit(submit)(event)}
          >
            <fieldset className="grid min-w-0 gap-6" disabled={busy}>
              <TextField
                label="Nome"
                required
                maxLength={100}
                autoComplete="off"
                error={errors.name?.message}
                {...register('name')}
              />
              <TextField
                label="E-mail"
                required
                type="email"
                maxLength={254}
                autoComplete="off"
                error={errors.email?.message}
                {...register('email')}
              />
              <TextField
                label="Telefone"
                required
                inputMode="tel"
                maxLength={25}
                autoComplete="off"
                error={errors.phone?.message}
                {...register('phone')}
              />
              <TextField
                label="Data de nascimento (opcional)"
                type="date"
                error={errors.birthDate?.message}
                {...register('birthDate')}
              />
              <TextareaField
                label="Anotações (opcional)"
                helper="Visível só para a gestão."
                rows={3}
                error={errors.notes?.message}
                {...register('notes')}
              />

              <div className="form-actions">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreating(false)}
                  disabled={busy}
                >
                  Cancelar
                </Button>
                <Button className="primary-action" type="submit" disabled={busy}>
                  {busy ? 'Cadastrando…' : 'Cadastrar cliente'}
                </Button>
              </div>
            </fieldset>
          </form>
        </PanelDialog>
      )}

      {panel && (
        <PanelDialog
          wide={panel.mode === 'edit'}
          title={PANEL_TITLE[panel.mode]}
          subtitle={panel.client.name}
          locked={panelBusy}
          onClose={() => setPanel(null)}
        >
          <ClientPanel id={panel.client.id} mode={panel.mode} onToast={setPanelBusy} />
        </PanelDialog>
      )}

      {deactivating && (
        <PanelDialog
          confirm
          title="Desativar cliente?"
          locked={toggling}
          onClose={() => setDeactivating(null)}
        >
          <p>
            {deactivating.name} sai das listagens e perde o acesso ao app. O histórico e os
            agendamentos são preservados, e você pode reativar depois.
          </p>
          <AlertDialogFooter>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              disabled={toggling}
              onClick={() => setDeactivating(null)}
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="rounded-full"
              disabled={toggling}
              onClick={() => setClientActive(deactivating, false, () => setDeactivating(null))}
            >
              {toggling ? 'Desativando…' : 'Desativar cliente'}
            </Button>
          </AlertDialogFooter>
        </PanelDialog>
      )}
    </div>
  );
}
