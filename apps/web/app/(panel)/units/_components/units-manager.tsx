'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { MoreHorizontal, Plus, Power, Trash2, Users } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { SelectField } from '../../../../components/form/form-field';
import { AlertDialogFooter } from '../../../../components/ui/alert-dialog';
import { Button } from '../../../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../../../components/ui/dropdown-menu';
import { isSessionError } from '../../../../lib/api';
import {
  useAssignManager,
  useCreateUnit,
  useManagerAccounts,
  useSetUnitActive,
  useUnitManagers,
} from '../../../../lib/hooks/use-units';
import { timezoneOptions } from '../../../../lib/timezones';
import { useUnitState } from '../../../../lib/unit-context';
import type { Unit } from '../../../../lib/units';
import { ErrorBanner } from '../../../_components/feedback';
import { PanelDialog } from '../../../_components/panel-dialog';
import { ActiveBadge, PageHeader } from '../../../_components/panel-ui';
import {
  AddressFields,
  ContactFields,
  emptyUnitForm,
  toEstablishmentInput,
  type UnitFormValues,
  unitFormSchema,
} from '../../_components/unit-fields';
import { useSession } from '../../_components/user-context';

const errorText = (error: unknown, fallback: string) =>
  error && !isSessionError(error) ? (error instanceof Error ? error.message : fallback) : '';

/** Unidades da rede: criação, situação e gestores. Escritas são do dono; a API também valida. */
export function UnitsManager() {
  const { user } = useSession();
  const { units, query } = useUnitState();
  const owner = user.role === 'OWNER';
  const [creating, setCreating] = useState(false);
  const [toggling, setToggling] = useState<Unit>();
  const [managing, setManaging] = useState<Unit>();

  return (
    <div className="min-h-[calc(100dvh-48px)] bg-muted text-base leading-6">
      <PageHeader title="Unidades" subtitle="Unidades da rede, situação e gestores com acesso.">
        {owner && (
          <Button
            type="button"
            className="primary-action min-h-12! text-base!"
            onClick={() => setCreating(true)}
          >
            <Plus aria-hidden="true" />
            Nova unidade
          </Button>
        )}
      </PageHeader>

      <div className="panel-content grid gap-4">
        <ErrorBanner
          error={query.isError ? query.error.message : ''}
          onRetry={() => void query.refetch()}
        />

        {!query.isPending && !units.length && (
          <p role="status" className="text-muted-foreground">
            Nenhuma unidade cadastrada.
          </p>
        )}

        {!!units.length && (
          <div className="overflow-hidden rounded-xl border bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left">
                <caption className="sr-only">Unidades da rede</caption>
                <thead className="bg-[#faf8f3] text-sm text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Unidade
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Fuso
                    </th>
                    <th scope="col" className="px-5 py-3 font-semibold">
                      Situação
                    </th>
                    {owner && (
                      <th scope="col" className="px-5 py-3">
                        <span className="sr-only">Ações</span>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {units.map((unit) => (
                    <tr
                      key={unit.id}
                      className={
                        unit.active
                          ? undefined
                          : 'bg-muted/30 opacity-60 transition hover:opacity-100'
                      }
                    >
                      <td className="px-5 py-4">
                        <p className="font-semibold">{unit.name}</p>
                        <p className="text-sm text-muted-foreground">{unit.address}</p>
                      </td>
                      <td className="px-5 py-4 text-sm">{unit.timezone}</td>
                      <td className="px-5 py-4">
                        <ActiveBadge active={unit.active} />
                      </td>
                      {owner && (
                        <td className="px-5 py-4">
                          <div className="flex justify-end">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon"
                                  className="rounded-full"
                                  aria-label={`Ações de ${unit.name}`}
                                >
                                  <MoreHorizontal aria-hidden="true" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end" className="min-w-44">
                                <DropdownMenuItem onSelect={() => setManaging(unit)}>
                                  <Users aria-hidden="true" />
                                  Gestores
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onSelect={() => setToggling(unit)}
                                  className={
                                    unit.active
                                      ? 'text-destructive focus:text-destructive'
                                      : undefined
                                  }
                                >
                                  <Power aria-hidden="true" />
                                  {unit.active ? 'Desativar' : 'Reativar'}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {creating && <CreateUnitDialog onClose={() => setCreating(false)} />}
      {toggling && <ToggleUnitDialog unit={toggling} onClose={() => setToggling(undefined)} />}
      {managing && <ManagersDialog unit={managing} onClose={() => setManaging(undefined)} />}
    </div>
  );
}

const createSchema = unitFormSchema.refine((values) => !!values.timezone, {
  path: ['timezone'],
  message: 'Selecione o fuso horário.',
});

function CreateUnitDialog({ onClose }: { onClose: () => void }) {
  const { onSessionExpired } = useSession();
  const create = useCreateUnit();
  const form = useForm<UnitFormValues>({
    resolver: zodResolver(createSchema),
    defaultValues: { ...emptyUnitForm, timezone: 'America/Sao_Paulo' },
  });
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty, isSubmitting },
  } = form;

  async function save(values: UnitFormValues) {
    try {
      const unit = await create.mutateAsync({
        ...toEstablishmentInput(values),
        timezone: values.timezone,
      });

      toast.success(`Unidade ${unit.name} criada.`, {
        description: 'Atribua gestores e cadastre serviços e profissionais nela.',
      });
      onClose();
    } catch (cause) {
      if (isSessionError(cause)) onSessionExpired();
      else toast.error(cause instanceof Error ? cause.message : 'Não foi possível concluir.');
    }
  }

  return (
    <PanelDialog wide title="Nova unidade" locked={isSubmitting} onClose={onClose}>
      <form
        className="grid gap-6"
        noValidate
        data-dirty={isDirty}
        onSubmit={(event) => void handleSubmit(save)(event)}
      >
        <ErrorBanner error={errorText(create.error, 'Não foi possível criar a unidade.')} />
        <fieldset disabled={isSubmitting} className="grid min-w-0 gap-6">
          <ContactFields form={form} disabled={isSubmitting} />
          <AddressFields form={form} disabled={isSubmitting} />
          <SelectField
            label="Fuso horário"
            required
            helper="Expediente, datas e promoções da unidade usam este fuso."
            options={timezoneOptions('America/Sao_Paulo')}
            error={errors.timezone?.message}
            {...register('timezone')}
          />
        </fieldset>
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" className="rounded-full" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" className="primary-action rounded-full" disabled={isSubmitting}>
            {isSubmitting ? 'Criando…' : 'Criar unidade'}
          </Button>
        </div>
      </form>
    </PanelDialog>
  );
}

function ToggleUnitDialog({ unit, onClose }: { unit: Unit; onClose: () => void }) {
  const { onSessionExpired } = useSession();
  const toggle = useSetUnitActive();

  return (
    <PanelDialog
      confirm
      title={unit.active ? `Desativar ${unit.name}?` : `Reativar ${unit.name}?`}
      locked={toggle.isPending}
      onClose={onClose}
    >
      <p>
        {unit.active
          ? 'A unidade some do aplicativo e deixa de aceitar novas reservas. As reservas existentes são mantidas e continuam no painel; nada é cancelado automaticamente.'
          : 'A unidade volta a aparecer no aplicativo e a aceitar reservas.'}
      </p>
      <ErrorBanner error={errorText(toggle.error, 'Não foi possível alterar a unidade.')} />
      <AlertDialogFooter>
        <Button type="button" variant="outline" className="rounded-full" onClick={onClose}>
          Voltar
        </Button>
        <Button
          type="button"
          variant={unit.active ? 'destructive' : 'default'}
          className="rounded-full"
          disabled={toggle.isPending}
          onClick={() =>
            toggle.mutate(
              { unitId: unit.id, active: !unit.active },
              {
                onSuccess: () => {
                  toast.success(unit.active ? 'Unidade desativada.' : 'Unidade reativada.');
                  onClose();
                },
                onError: (cause) => {
                  if (isSessionError(cause)) onSessionExpired();
                  else
                    toast.error(
                      cause instanceof Error ? cause.message : 'Não foi possível concluir.',
                    );
                },
              },
            )
          }
        >
          {unit.active ? 'Desativar' : 'Reativar'}
        </Button>
      </AlertDialogFooter>
    </PanelDialog>
  );
}

function ManagersDialog({ unit, onClose }: { unit: Unit; onClose: () => void }) {
  const { onSessionExpired } = useSession();
  const assigned = useUnitManagers(unit.id);
  const accounts = useManagerAccounts();
  const change = useAssignManager(unit.id);
  const [selected, setSelected] = useState('');
  const [removing, setRemoving] = useState<{ id: string; name: string } | null>(null);
  const available = (accounts.data ?? []).filter(
    (account) => !assigned.data?.some((manager) => manager.id === account.id),
  );
  const loadError = assigned.error ?? accounts.error;

  function run(userId: string, isAssigned: boolean) {
    change.mutate(
      { userId, assigned: isAssigned },
      {
        onSuccess: () => {
          setSelected('');
          setRemoving(null);
          toast.success(isAssigned ? 'Gestor atribuído.' : 'Acesso removido.');
        },
        onError: (cause) => {
          if (isSessionError(cause)) onSessionExpired();
          else toast.error(cause instanceof Error ? cause.message : 'Não foi possível concluir.');
        },
      },
    );
  }

  return (
    <PanelDialog
      title={`Gestores de ${unit.name}`}
      subtitle="Gestores só acessam as unidades atribuídas a eles."
      locked={change.isPending}
      onClose={onClose}
    >
      <div className="grid gap-4">
        <ErrorBanner
          error={
            errorText(loadError, 'Não foi possível carregar os gestores.') ||
            errorText(change.error, 'Não foi possível alterar o acesso.')
          }
        />

        <div className="flex flex-wrap items-end gap-3">
          <SelectField
            className="min-w-60 flex-1"
            label="Adicionar gestor"
            placeholder={available.length ? 'Selecione' : 'Nenhuma conta disponível'}
            options={available.map((account) => ({
              value: account.id,
              label: `${account.name} (${account.email})`,
            }))}
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
            disabled={change.isPending || !available.length}
          />
          <Button
            type="button"
            className="primary-action rounded-full"
            disabled={!selected || change.isPending}
            onClick={() => run(selected, true)}
          >
            Atribuir
          </Button>
        </div>

        {assigned.isPending ? (
          <p role="status" className="text-muted-foreground">
            Carregando gestores…
          </p>
        ) : assigned.data?.length ? (
          <div className="overflow-hidden rounded-xl border">
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">Gestores com acesso a {unit.name}</caption>
              <thead className="bg-[#faf8f3] text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2 font-semibold">
                    Gestor
                  </th>
                  <th scope="col" className="w-16 px-4 py-2">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y border-t">
                {assigned.data.map((manager) => (
                  <tr key={manager.id}>
                    <td className="px-4 py-2">
                      <p className="truncate font-semibold">{manager.name}</p>
                      <p className="truncate text-muted-foreground">{manager.email}</p>
                    </td>
                    <td className="px-4 py-2 text-right">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="rounded-full text-destructive hover:bg-[#fff0f0]! hover:text-destructive"
                        disabled={change.isPending}
                        aria-label={`Remover acesso de ${manager.name}`}
                        onClick={() => setRemoving({ id: manager.id, name: manager.name })}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-muted-foreground">Nenhum gestor atribuído.</p>
        )}

        <p className="text-sm text-muted-foreground">
          Contas de gestor são criadas fora do painel; aqui só se concede ou remove acesso.
        </p>
      </div>

      {removing && (
        <PanelDialog
          confirm
          title={`Remover acesso de ${removing.name}?`}
          locked={change.isPending}
          onClose={() => setRemoving(null)}
        >
          <p>
            {removing.name} deixará de acessar {unit.name}. As reservas da unidade são mantidas.
          </p>
          <AlertDialogFooter>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              onClick={() => setRemoving(null)}
            >
              Voltar
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="rounded-full"
              disabled={change.isPending}
              onClick={() => run(removing.id, false)}
            >
              Remover
            </Button>
          </AlertDialogFooter>
        </PanelDialog>
      )}
    </PanelDialog>
  );
}
