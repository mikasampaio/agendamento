'use client';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { api, signalSessionChange } from '../../lib/api';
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
    <main>
      <h1>Entrar no painel</h1>
      <p>Acesso exclusivo do gestor.</p>
      <form onSubmit={submit}>
        <label>
          E-mail
          <input name="email" type="email" autoComplete="username" required maxLength={254} />
        </label>
        <label>
          Senha
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            maxLength={128}
          />
        </label>
        <button type="submit" disabled={busy}>
          {busy ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
      <p role="alert">{message}</p>
      <Link href="/forgot-password">Esqueci minha senha</Link>
    </main>
  );
}
