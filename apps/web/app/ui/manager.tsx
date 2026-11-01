'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api, manager, signalSessionChange, type User } from '../../lib/api';
import { AgendaManager } from './appointments/agenda-manager';
import { CatalogManager } from './catalog/catalog-manager';
export function Manager() {
  // Server validates the page; private data is revealed only after browser revalidation too.
  const [user, setUser] = useState<User | null>(null);
  const [message, setMessage] = useState('Verificando sessão…');
  const [readOnly, setReadOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [concealed, setConcealed] = useState(true);
  const generation = useRef(0);
  const logout = useCallback(async () => {
    generation.current++;
    setUser(null);
    setBusy(true);
    setMessage('Encerrando sessão…');
    sessionStorage.setItem('logoutPending', '1');
    try {
      await api('/auth/web/logout');
      sessionStorage.removeItem('logoutPending');
      signalSessionChange();
      window.location.replace('/login');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Tente encerrar a sessão novamente.');
    } finally {
      setBusy(false);
    }
  }, []);
  const verify = useCallback(
    async (background = false) => {
      if (sessionStorage.getItem('logoutPending')) {
        await logout();
        return;
      }
      const version = ++generation.current;
      if (!background) {
        setConcealed(true);
        setMessage('Verificando sessão…');
      }
      try {
        const current = await manager();
        if (version === generation.current) {
          setUser(current);
          setConcealed(false);
          setMessage('');
        }
      } catch (error) {
        if (version !== generation.current) return;

        setConcealed(true);

        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
          setUser(null);
          window.location.replace('/login?reason=expired');
          return;
        }
        setMessage(error instanceof Error ? error.message : 'Não foi possível verificar a sessão.');
      }
    },
    [logout],
  );
  useEffect(() => {
    void verify();
    void api<{ readOnly: boolean }>('/demo/status', undefined, 'GET')
      .then((status) => setReadOnly(status.readOnly))
      .catch(() => {});
    const focus = () => {
      void verify();
    };
    const visibility = () => {
      if (document.visibilityState === 'hidden') {
        generation.current++;
        setConcealed(true);
      } else void verify();
    };
    const changed = (event: StorageEvent) => {
      if (event.key === 'barbearia.sessionChanged') {
        generation.current++;
        setUser(null);
        window.location.replace('/');
      }
    };
    window.addEventListener('storage', changed);
    const timer = window.setInterval(() => {
      void verify(true);
    }, 60_000);
    window.addEventListener('pageshow', focus);
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      generation.current++;
      clearInterval(timer);
      window.removeEventListener('storage', changed);
      window.removeEventListener('pageshow', focus);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [verify]);
  const sessionExpired = useCallback(() => {
    void verify();
  }, [verify]);

  return (
    <main className="manager-page">
      <h1>Painel do gestor</h1>
      {readOnly && (
        <p role="status">
          Demonstração pública somente leitura. Explore catálogo e histórico. Para criar ou alterar
          dados, execute o projeto localmente conforme o README.
        </p>
      )}
      {user ? (
        <div key={user.id} hidden={concealed}>
          <p>Olá, {user.name}. Acesso de gestor validado no servidor.</p>
          <p>{user.email}</p>
          <AgendaManager managerId={user.id} onSessionExpired={sessionExpired} />
          <CatalogManager onSessionExpired={sessionExpired} />
        </div>
      ) : null}
      {(!user || concealed) && <p role="status">{message || 'Verificando sessão…'}</p>}
      <button type="button" disabled={busy} onClick={() => void logout()}>
        Sair
      </button>
      {(!user || concealed) && (
        <button type="button" disabled={busy} onClick={() => void verify()}>
          Tentar novamente
        </button>
      )}
    </main>
  );
}
