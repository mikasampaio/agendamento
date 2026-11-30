'use client';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { api, signalSessionChange } from '../../../lib/api';

import { PasswordField } from '../../_components/password-field';

export default function Login() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setMessage('');
    try {
      if (sessionStorage.getItem('logoutPending')) {
        await api('/auth/web/logout');
        sessionStorage.removeItem('logoutPending');
      }
      await api('/auth/web/login', { email: data.get('email'), password: data.get('password') });
      signalSessionChange();
      window.location.replace('/');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível entrar.');
      setBusy(false);
    }
  }
  return (
    <>
      <header>
        <h1>Entrar</h1>
        <p>Acesso do gestor da barbearia.</p>
      </header>
      {message && (
        <p className="error-notice" role="alert">
          {message}
        </p>
      )}
      <form onSubmit={submit}>
        <fieldset disabled={busy} className="auth-fields">
          <label>
            E-mail
            <Input
              name="email"
              type="email"
              autoComplete="username"
              placeholder="nome@barbearia.com.br"
              required
              maxLength={254}
            />
          </label>

          <div>
            <PasswordField name="password" label="Senha" />
            <Link className="forgot-link" href="/forgot-password">
              Esqueci minha senha
            </Link>
          </div>

          <Button className="primary-action" type="submit">
            {busy ? 'Entrando…' : 'Entrar'}
          </Button>
        </fieldset>
      </form>
      <p className="auth-footnote">
        Não há cadastro público. O acesso de gestor é criado pela equipe responsável pelo sistema.
      </p>
    </>
  );
}
