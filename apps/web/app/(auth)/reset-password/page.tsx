'use client';
import Link from 'next/link';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { ApiError, api } from '../../../lib/api';

import { Icon } from '../../_components/panel-ui';
import { PasswordField } from '../../_components/password-field';

type Phase =
  | { kind: 'loading' }
  | { kind: 'invalid' }
  | { kind: 'form'; showTokenInput: boolean }
  | { kind: 'done'; message: string };

export default function Reset() {
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    const parsed = new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '';
    setToken(parsed);
    window.history.replaceState(null, '', '/reset-password');
    setPhase(parsed ? { kind: 'form', showTokenInput: false } : { kind: 'invalid' });
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    if (data.get('password') !== data.get('confirmation')) {
      setFormError('As senhas não coincidem. Digite a mesma senha nos dois campos.');
      return;
    }
    setBusy(true);
    setFormError('');
    try {
      const result = await api<{ message: string }>('/auth/reset-password', {
        token,
        password: data.get('password'),
      });
      setToken('');
      setPhase({ kind: 'done', message: result.message });
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) setPhase({ kind: 'invalid' });
      setFormError(error instanceof Error ? error.message : 'Não foi possível alterar a senha.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {phase.kind === 'done' ? (
        <>
          <span className="auth-state-icon">
            <Icon name="success" />
          </span>
          <header>
            <h1>Senha redefinida</h1>
            <p>{phase.message || 'Sua nova senha já está valendo. Entre para continuar.'}</p>
          </header>
          <Button asChild variant="default">
            <Link className="auth-primary-link" href="/login">
              Ir para o login
            </Link>
          </Button>
        </>
      ) : phase.kind === 'invalid' ? (
        <>
          <span className="auth-state-icon">
            <Icon name="alert" />
          </span>
          <header>
            <h1>Link inválido ou expirado</h1>
            <p>
              Abra o link enviado por e-mail. Se já foi usado ou passou do prazo de 15 minutos, peça
              um novo link.
            </p>
          </header>
          <Button asChild variant="default">
            <Link className="auth-primary-link" href="/forgot-password">
              Solicitar novo link
            </Link>
          </Button>
          <Button
            className="auth-text-button"
            type="button"
            onClick={() => setPhase({ kind: 'form', showTokenInput: true })}
          >
            Inserir código do e-mail
          </Button>
          <Link href="/login">Voltar para o login</Link>
        </>
      ) : (
        <>
          <header>
            <h1>Criar nova senha</h1>
            <p>Escolha uma senha que você não use em outros serviços.</p>
          </header>
          {formError && (
            <p className="error-notice" role="alert">
              {formError}
            </p>
          )}
          <form onSubmit={submit}>
            <fieldset disabled={busy || phase.kind === 'loading'} className="auth-fields">
              {phase.kind === 'form' && phase.showTokenInput && (
                <label>
                  Código do e-mail
                  <Input
                    value={token}
                    onChange={(event) => setToken(event.target.value)}
                    required
                    autoComplete="off"
                    maxLength={64}
                  />
                </label>
              )}
              <PasswordField label="Nova senha" name="password" newPassword />
              <PasswordField label="Confirmar nova senha" name="confirmation" newPassword />
              <Button className="primary-action" type="submit" disabled={!token}>
                {busy ? 'Salvando…' : 'Salvar nova senha'}
              </Button>
            </fieldset>
          </form>
          {token && (
            <a href={`barbearia://reset-password?token=${encodeURIComponent(token)}`}>
              Continuar no app
            </a>
          )}
        </>
      )}
    </>
  );
}
