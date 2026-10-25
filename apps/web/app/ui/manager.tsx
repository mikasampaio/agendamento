'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api, manager, signalSessionChange, type User } from '../../lib/api';
export function Manager() {
  // Server validates the page; private data is revealed only after browser revalidation too.
  const [user, setUser] = useState<User | null>(null);
  const [message, setMessage] = useState('Verificando sessão…');
  const [busy, setBusy] = useState(false);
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
  const verify = useCallback(async () => {
    if (sessionStorage.getItem('logoutPending')) {
      await logout();
      return;
    }
    const version = ++generation.current;
    setUser(null);
    setMessage('Verificando sessão…');
    try {
      const current = await manager();
      if (version === generation.current) {
        setUser(current);
        setMessage('');
      }
    } catch (error) {
      if (version !== generation.current) return;
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        window.location.replace('/login?reason=expired');
        return;
      }
      setMessage(error instanceof Error ? error.message : 'Não foi possível verificar a sessão.');
    }
  }, [logout]);
  useEffect(() => {
    void verify();
    const focus = () => {
      void verify();
    };
    const visibility = () => {
      if (document.visibilityState === 'hidden') {
        generation.current++;
        setUser(null);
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
      void verify();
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
  return (
    <main>
      <h1>Painel do gestor</h1>
      {user ? (
        <>
          <p>Olá, {user.name}. Acesso de gestor validado no servidor.</p>
          <p>{user.email}</p>
          <p>A operação da agenda será implementada em outra entrega.</p>
        </>
      ) : (
        <p role="status">{message}</p>
      )}
      <button type="button" disabled={busy} onClick={() => void logout()}>
        Sair
      </button>
      {!user && (
        <button type="button" disabled={busy} onClick={() => void verify()}>
          Tentar novamente
        </button>
      )}
    </main>
  );
}
