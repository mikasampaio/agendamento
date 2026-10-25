'use client';
import Link from 'next/link';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
export default function Reset() {
  const [token, setToken] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const initialized = useRef(false);
  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;
    setToken(new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '');
    window.history.replaceState(null, '', '/reset-password');
  }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setMessage('');
    try {
      const result = await api<{ message: string }>('/auth/reset-password', {
        token,
        password: data.get('password'),
      });
      setToken('');
      setDone(true);
      setMessage(result.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível alterar a senha.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main>
      <h1>Redefinir senha</h1>
      {!done && (
        <>
          <form onSubmit={submit}>
            <label>
              Código do e-mail
              <input
                value={token}
                onChange={(e) => setToken(e.target.value)}
                required
                autoComplete="off"
                maxLength={64}
              />
            </label>
            <label>
              Nova senha (12 a 128 caracteres)
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                required
                minLength={12}
                maxLength={128}
              />
            </label>
            <button type="submit" disabled={busy || !token}>
              {busy ? 'Salvando…' : 'Salvar nova senha'}
            </button>
          </form>
          {token && (
            <a href={`barbearia://reset-password?token=${encodeURIComponent(token)}`}>
              Continuar no app
            </a>
          )}
        </>
      )}
      <p role="status">{message}</p>
      <Link href="/login">Ir para login</Link>
    </main>
  );
}
