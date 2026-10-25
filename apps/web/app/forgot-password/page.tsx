'use client';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { api } from '../../lib/api';
export default function Forgot() {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setMessage('');
    try {
      const result = await api<{ message: string }>('/auth/forgot-password', {
        email: data.get('email'),
      });
      setMessage(result.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível solicitar.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <main>
      <h1>Recuperar senha</h1>
      <form onSubmit={submit}>
        <label>
          E-mail
          <input type="email" name="email" autoComplete="email" required maxLength={254} />
        </label>
        <button type="submit" disabled={busy}>
          {busy ? 'Enviando…' : 'Enviar instruções'}
        </button>
      </form>
      <p role="status">{message}</p>
      <Link href="/login">Voltar ao login</Link>
    </main>
  );
}
