'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { PhoneInput } from '../../../../components/phone-input';
import { Button } from '../../../../components/ui/button';
import { Input } from '../../../../components/ui/input';
import { api, isSessionError, type User } from '../../../../lib/api';
import { formatPhone, isCompletePhone, phoneDigits } from '../../../../lib/phone';
import { cn } from '../../../../lib/utils';
import { Avatar, Icon, PageHeader } from '../../../_components/panel-ui';
import { useSession } from '../../_components/user-context';

const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Informe pelo menos 2 caracteres.')
    .max(100, 'Use no máximo 100 caracteres.'),
  phone: z.string().refine(isCompletePhone, 'Informe DDD e número completos.'),
});

type ProfileValues = z.infer<typeof profileSchema>;

// `.panel-main input/button` (panel.css, fora de camadas) vence utilitários; `!` garante o tamanho.
const fieldLabel = 'grid gap-2 font-semibold';
const fieldInput = 'min-h-12! text-base! leading-6!';
const fieldError = 'text-sm font-normal text-destructive';
const actionButton = 'min-h-12! rounded-full! text-base!';

function toFormValues(user: User): ProfileValues {
  return { name: user.name, phone: formatPhone(user.phone) };
}

export function Profile() {
  const { user, onSessionExpired, onLogout, onUserSaved } = useSession();

  const {
    control,
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting, isSubmitSuccessful },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: toFormValues(user),
  });

  async function save(values: ProfileValues) {
    try {
      const updated = await api<User>(
        '/auth/me',
        { name: values.name, phone: phoneDigits(values.phone) },
        'PATCH',
      );

      onUserSaved(updated);
      reset(toFormValues(updated), { keepIsSubmitSuccessful: true });
    } catch (cause) {
      if (isSessionError(cause)) {
        onSessionExpired();
        return;
      }

      setError('root', {
        message: cause instanceof Error ? cause.message : 'Não foi possível salvar o perfil.',
      });

      throw cause;
    }
  }

  const showSuccess = isSubmitSuccessful && !isDirty;

  return (
    <div className="min-h-[calc(100dvh-48px)] bg-muted text-base leading-6">
      <PageHeader title="Meu perfil" subtitle="Seus dados como gestor da barbearia." />
      <div className="panel-content">
        <div className="grid gap-4">
          {showSuccess && (
            <p className="success-notice" role="status">
              Perfil atualizado com sucesso.
            </p>
          )}

          {errors.root && (
            <p className="error-notice" role="alert">
              {errors.root.message}
            </p>
          )}

          <form
            className="overflow-hidden rounded-xl border bg-white shadow-xs"
            noValidate
            onSubmit={(event) => void handleSubmit(save)(event).catch(() => undefined)}
          >
            <div className="mx-5 flex items-center gap-4 border-b pt-6 pb-5 md:mx-6">
              <Avatar name={user.name} className="size-16! text-[22px]!" />
              <div>
                <strong className="block text-lg leading-7">{user.name}</strong>
                <small className="block text-sm text-muted-foreground">Gestor da barbearia</small>
              </div>
            </div>

            <fieldset className="grid min-w-0 gap-6 px-5 pt-5 pb-6 md:px-6" disabled={isSubmitting}>
              <div className="grid gap-6 md:grid-cols-2">
                <label className={fieldLabel}>
                  Nome *
                  <Input
                    {...register('name')}
                    className={fieldInput}
                    maxLength={100}
                    autoComplete="name"
                    aria-invalid={errors.name ? true : undefined}
                    aria-describedby={errors.name ? 'profile-name-error' : undefined}
                  />
                  {errors.name && (
                    <small id="profile-name-error" className={fieldError}>
                      {errors.name.message}
                    </small>
                  )}
                </label>

                <label className={fieldLabel} htmlFor="profile-phone">
                  Telefone *
                  <Controller
                    control={control}
                    name="phone"
                    render={({ field }) => (
                      <PhoneInput
                        ref={field.ref}
                        id="profile-phone"
                        className={fieldInput}
                        name={field.name}
                        value={field.value}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        aria-invalid={errors.phone ? true : undefined}
                        aria-describedby={errors.phone ? 'profile-phone-error' : undefined}
                      />
                    )}
                  />
                  {errors.phone && (
                    <small id="profile-phone-error" className={fieldError}>
                      {errors.phone.message}
                    </small>
                  )}
                </label>
              </div>

              <label className={fieldLabel}>
                E-mail de identificação
                <Input className={fieldInput} type="email" value={user.email} readOnly disabled />
              </label>
            </fieldset>

            <div className="flex flex-col gap-4 border-t bg-[#fafbfc] px-5 py-4 md:flex-row md:items-center md:justify-between md:px-6">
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
                  className={cn(actionButton, 'flex-1 md:flex-none')}
                  disabled={isSubmitting || !isDirty}
                  onClick={() => reset(toFormValues(user))}
                >
                  Descartar
                </Button>
                <Button
                  className={cn('primary-action', actionButton, 'flex-1 md:flex-none')}
                  disabled={isSubmitting || !isDirty}
                  type="submit"
                >
                  {isSubmitting ? 'Salvando…' : 'Salvar alterações'}
                </Button>
              </div>
            </div>
          </form>

          <section
            className="flex flex-wrap items-center gap-4 rounded-xl border bg-white p-5 shadow-xs md:flex-nowrap md:p-6"
            aria-labelledby="session-title"
          >
            <span
              className="grid size-11 flex-none place-items-center rounded-full bg-muted"
              aria-hidden="true"
            >
              <Icon name="lock" />
            </span>

            <div className="min-w-0 flex-1 basis-[calc(100%-60px)] md:basis-auto">
              <h2 id="session-title" className="text-lg leading-7 font-semibold">
                Sessão
              </h2>
              <p className="text-muted-foreground [overflow-wrap:anywhere]">
                Conectado como{' '}
                <strong className="font-semibold text-foreground">{user.email}</strong>. Ao sair,
                será necessário entrar novamente com e-mail e senha.
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              className={cn(
                actionButton,
                'w-full flex-none border-[#f3b4ae]! font-semibold! text-destructive! hover:border-destructive! hover:bg-[#fff0f0]! md:w-auto',
              )}
              onClick={onLogout}
            >
              {/* Recolore o ícone escuro para o vermelho de ação destrutiva (#b42318) */}
              <span
                className="inline-flex [filter:brightness(0)_saturate(100%)_invert(16%)_sepia(77%)_saturate(3600%)_hue-rotate(352deg)_brightness(88%)]"
                aria-hidden="true"
              >
                <Icon name="logout" />
              </span>
              Sair do painel
            </Button>
          </section>
        </div>
      </div>
    </div>
  );
}
