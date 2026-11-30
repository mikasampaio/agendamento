'use client';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { api } from '../../../lib/api';

import { Icon } from '../../_components/panel-ui';

export default function Forgot() {
  const [sent, setSent] = useState(false);
  const [email, setEmail] = useState('');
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
      setSent(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível solicitar.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {sent ? (
        <>
          <span className="auth-state-icon">
            <Icon name="email" />
          </span>
          <header>
            <h1>Verifique seu e-mail</h1>
            <p>
              Se houver uma conta com {email}, enviamos um link para criar uma nova senha. O link
              vale por 15 minutos.
            </p>
          </header>
          <p className="field-help">
            Não recebeu? Confira a caixa de spam. Em desenvolvimento, a mensagem é capturada no
            Mailpit local.
          </p>
          <Button asChild variant="default">
            <Link className="auth-primary-link" href="/login">
              Voltar para o login
            </Link>
          </Button>
          <Button
            type="button"
            className="auth-text-button"
            onClick={() => {
              setSent(false);
              setMessage('');
            }}
          >
            Solicitar novamente
          </Button>
        </>
      ) : (
        <>
          <Link className="back-link" href="/login">
            <Icon name="previous" />
            Voltar para o login
          </Link>
          <header>
            <h1>Recuperar senha</h1>
            <p>
              Informe o e-mail de acesso. Se ele estiver cadastrado, enviaremos um link para criar
              uma nova senha.
            </p>
          </header>
          {message && (
            <p className="error-notice" role="alert">
              {message}
            </p>
          )}
          <form onSubmit={submit}>
            <fieldset disabled={busy} className="auth-fields recover-fields">
              <label>
                E-mail
                <Input
                  type="email"
                  name="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="email"
                  placeholder="nome@barbearia.com.br"
                  required
                  maxLength={254}
                />
              </label>
              <Button className="primary-action" type="submit">
                {busy ? 'Enviando…' : 'Enviar link'}
              </Button>
            </fieldset>
          </form>
        </>
      )}
    </>
  );
}
