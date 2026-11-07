'use client';
import { useEffect, useState } from 'react';
import { Button } from '../../../components/ui/button';
import { ApiError, manager } from '../../../lib/api';

let restore: Promise<unknown> | null = null;

export default function Renew() {
  const [message, setMessage] = useState('Restaurando sessão…');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setMessage(retry === 0 ? 'Restaurando sessão…' : 'Tentando restaurar sessão…');
    let active = true;
    restore ??= manager().finally(() => {
      restore = null;
    });
    restore
      .then(() => {
        if (active) window.location.replace('/');
      })
      .catch((error) => {
        if (!active) return;
        if (error instanceof ApiError && [401, 403].includes(error.status))
          window.location.replace('/login?reason=expired');
        else setMessage(error instanceof Error ? error.message : 'Falha ao restaurar sessão.');
      });
    return () => {
      active = false;
    };
  }, [retry]);
  return (
    <main>
      <h1>Verificando acesso</h1>
      <p role="status">{message}</p>
      <Button type="button" onClick={() => setRetry((v) => v + 1)}>
        Tentar novamente
      </Button>
      <a href="/login">Voltar ao login</a>
    </main>
  );
}
