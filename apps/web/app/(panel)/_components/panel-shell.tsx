'use client';

import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { ChevronsUpDown, LogOut, UserRound } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../../components/ui/dropdown-menu';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from '../../../components/ui/sidebar';
import { ApiError, api, manager, signalSessionChange, type User } from '../../../lib/api';
import { Drawer } from '../../_components/drawer';
import { Avatar, Brand, Icon } from '../../_components/panel-ui';
import { QueryProvider } from '../../_components/query-provider';
import { UserContext } from './user-context';

const navigation = [
  { path: '/agenda', label: 'Agenda', icon: 'agenda' },
  { path: '/services', label: 'Serviços', icon: 'services' },
  { path: '/professionals', label: 'Profissionais', icon: 'professionals' },
  { path: '/availability', label: 'Expedientes e bloqueios', icon: 'clock' },
  { path: '/settings', label: 'Configurações', icon: 'settings' },
];

export function PanelShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [logoutConfirm, setLogoutConfirm] = useState(false);
  const [nextPath, setNextPath] = useState<string | null>(null);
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

    const onPageShow = () => {
      void verify();
    };
    const onFocus = () => {
      void verify(true);
    };
    const visibility = () => {
      if (document.visibilityState === 'hidden') {
        generation.current++;
        setConcealed(true);
      } else void verify(true);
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
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', visibility);

    return () => {
      generation.current++;
      clearInterval(timer);
      window.removeEventListener('storage', changed);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [verify]);

  useEffect(() => {
    const protectDraft = (event: BeforeUnloadEvent) => {
      if (document.querySelector('form[data-dirty="true"]')) event.preventDefault();
    };
    window.addEventListener('beforeunload', protectDraft);
    return () => window.removeEventListener('beforeunload', protectDraft);
  }, []);

  const sessionExpired = useCallback(() => {
    void verify();
  }, [verify]);

  function navigate(destination: string) {
    if (destination === pathname) return;

    const dirty = [...document.querySelectorAll('form[data-dirty="true"]')].some(
      (form) => !form.closest('[hidden]'),
    );

    if (dirty) setNextPath(destination);
    else router.push(destination);
  }

  return (
    <QueryProvider>
      <SidebarProvider>
        <a className="skip-link sr-only focus:not-sr-only" href="#panel-content">
          Pular para o conteúdo
        </a>
        <Sidebar collapsible="icon">
          <SidebarHeader>
            <div className="flex items-center gap-2 px-2 py-1">
              <Brand />
            </div>
          </SidebarHeader>

          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>Gestão</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {navigation.map(({ path, label, icon }) => (
                    <SidebarMenuItem key={path}>
                      <SidebarMenuButton
                        tooltip={label}
                        isActive={pathname === path}
                        onClick={() => navigate(path)}
                      >
                        <Icon name={icon === 'agenda' ? 'agenda-neutral' : icon} />
                        <span>{label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter>
            <SidebarMenu>
              <SidebarMenuItem>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <SidebarMenuButton
                      size="lg"
                      tooltip={user?.name ?? 'Gestor'}
                      className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                    >
                      <Avatar name={user?.name ?? ''} />
                      <div className="flex flex-col text-left leading-tight">
                        <span className="truncate font-semibold">{user?.name ?? '…'}</span>
                        <span className="truncate text-xs text-sidebar-foreground/60">Gestor</span>
                      </div>
                      <ChevronsUpDown className="ml-auto size-4 shrink-0" />
                    </SidebarMenuButton>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    side="top"
                    align="end"
                    sideOffset={4}
                    className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg font-[Manrope,sans-serif]"
                  >
                    {user && (
                      <>
                        <DropdownMenuLabel className="flex items-center gap-2 p-2">
                          <Avatar name={user.name} />
                          <div className="flex flex-col leading-tight">
                            <span className="truncate font-semibold">{user.name}</span>
                            <span className="truncate text-xs text-muted-foreground">{user.email}</span>
                          </div>
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                      </>
                    )}
                    <DropdownMenuItem onClick={() => navigate('/profile')}>
                      <UserRound />
                      Perfil
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onClick={() => setLogoutConfirm(true)}
                      disabled={busy}
                    >
                      <LogOut />
                      {busy ? 'Saindo…' : 'Sair'}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>

          <SidebarRail />
        </Sidebar>

        <SidebarInset>
          <header className="panel-topbar flex h-12 items-center gap-2 border-b px-4">
            <SidebarTrigger className="-ml-1" />
            {readOnly && (
              <p className="demo-banner text-sm" role="status">
                Modo demonstração — somente leitura.
              </p>
            )}
          </header>

          <div id="panel-content" className="panel-main" tabIndex={-1}>
            {user && (
              <div key={user.id} hidden={concealed}>
                <UserContext
                  value={{
                    userId: user.id,
                    user,
                    onSessionExpired: sessionExpired,
                    onLogout: () => setLogoutConfirm(true),
                    onUserSaved: setUser,
                  }}
                >
                  {children}
                </UserContext>
              </div>
            )}
            {(!user || concealed) && (
              <div className="session-status">
                <p role="status">{message || 'Verificando sessão…'}</p>
                <Button type="button" disabled={busy} onClick={() => void verify()}>
                  Tentar novamente
                </Button>
              </div>
            )}
          </div>
        </SidebarInset>

        {logoutConfirm && (
          <Drawer modal title="Sair do painel?" locked={busy} onClose={() => setLogoutConfirm(false)}>
            <p>Você precisará entrar novamente para acessar o painel.</p>
            <div className="form-actions">
              <Button type="button" onClick={() => setLogoutConfirm(false)}>
                Voltar
              </Button>
              <Button
                type="button"
                className="primary-action"
                disabled={busy}
                onClick={() => {
                  setLogoutConfirm(false);
                  void logout();
                }}
              >
                Sair
              </Button>
            </div>
          </Drawer>
        )}

        {nextPath && (
          <Drawer
            modal
            title="Descartar alterações?"
            locked={false}
            onClose={() => setNextPath(null)}
          >
            <p>As alterações não salvas serão perdidas.</p>
            <div className="form-actions">
              <Button type="button" onClick={() => setNextPath(null)}>
                Continuar editando
              </Button>
              <Button
                type="button"
                className="primary-action"
                onClick={() => {
                  document
                    .querySelectorAll<HTMLFormElement>('form[data-dirty="true"]')
                    .forEach((form) => {
                      form.reset();
                    });
                  router.push(nextPath);
                  setNextPath(null);
                }}
              >
                Descartar e sair
              </Button>
            </div>
          </Drawer>
        )}
      </SidebarProvider>
    </QueryProvider>
  );
}
