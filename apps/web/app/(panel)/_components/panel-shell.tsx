'use client';

import {
  Building2,
  ChevronsUpDown,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  ServerOff,
  Tags,
  UserRound,
  Users,
} from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AlertDialogFooter } from '../../../components/ui/alert-dialog';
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
import { Toaster } from '../../../components/ui/sonner';
import { ApiError, api, manager, signalSessionChange, type User } from '../../../lib/api';
import { UnitProvider, useUnitState } from '../../../lib/unit-context';
import { AccessDenied } from '../../_components/feedback';
import { PanelDialog } from '../../_components/panel-dialog';
import { Avatar, Brand, Icon } from '../../_components/panel-ui';
import { QueryProvider } from '../../_components/query-provider';
import { UnitGate, UnitSwitcher } from './unit-switcher';
import { UserContext } from './user-context';

const navigation = [
  { path: '/dashboard', label: 'Visão geral', icon: 'dashboard' },
  { path: '/agenda', label: 'Agenda', icon: 'agenda' },
  { path: '/clients', label: 'Clientes', icon: 'clients' },
  { path: '/services', label: 'Serviços', icon: 'services' },
  { path: '/professionals', label: 'Profissionais', icon: 'professionals' },
  { path: '/availability', label: 'Expedientes e bloqueios', icon: 'clock' },
  { path: '/settings', label: 'Configurações', icon: 'settings' },
];

export function PanelShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [logoutConfirm, setLogoutConfirm] = useState(false);
  /** Ação pendente de confirmação por haver formulário alterado (navegar ou trocar unidade). */
  const [discardThen, setDiscardThen] = useState<(() => void) | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [message, setMessage] = useState('Verificando sessão…');
  const [readOnly, setReadOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [concealed, setConcealed] = useState(true);
  /** API inacessível (rede/servidor fora): tenta de novo sozinho até voltar. */
  const [offline, setOffline] = useState(false);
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
          setOffline(false);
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

        // status 0 = sem resposta (servidor fora do ar, rede ou tempo esgotado).
        const unreachable = error instanceof ApiError && error.status === 0;

        setOffline(unreachable);
        setMessage(
          unreachable
            ? ''
            : error instanceof Error
              ? error.message
              : 'Não foi possível verificar a sessão.',
        );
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

  // Enquanto a API estiver fora, verifica a cada 5 s e volta sozinho quando ela responder.
  useEffect(() => {
    if (!offline) return;

    const retry = window.setInterval(() => void verify(true), 5_000);

    return () => clearInterval(retry);
  }, [offline, verify]);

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

  function guarded(action: () => void) {
    const dirty = [...document.querySelectorAll('form[data-dirty="true"]')].some(
      (form) => !form.closest('[hidden]'),
    );

    if (dirty) setDiscardThen(() => action);
    else action();
  }

  function navigate(destination: string) {
    if (destination !== pathname) guarded(() => router.push(destination));
  }

  const owner = user?.role === 'OWNER';
  const items = owner
    ? [
        ...navigation,
        { path: '/categories', label: 'Categorias', icon: 'categories' },
        { path: '/units', label: 'Unidades', icon: 'units' },
      ]
    : navigation;

  return (
    <QueryProvider>
      <UnitProvider enabled={!!user} onSessionError={sessionExpired}>
        {/* `.manager-page` é a raiz usada por usePanelSurface para portais (drawers, menus). */}
        <SidebarProvider className="manager-page">
          <a className="skip-link sr-only focus:not-sr-only" href="#panel-content">
            Pular para o conteúdo
          </a>
          <Sidebar collapsible="icon">
            <SidebarHeader>
              <div className="panel-sidebar-header flex items-center justify-between gap-2 px-2 py-1">
                <Brand />
                {/* Alternância por dentro do sidebar (desktop); no mobile o gatilho fica na barra de topo. */}
                <SidebarTrigger className="hidden md:flex" />
              </div>
            </SidebarHeader>

            <SidebarContent>
              <SidebarGroup>
                <SidebarGroupLabel>Gestão</SidebarGroupLabel>
                <SidebarGroupContent>
                  <SidebarMenu>
                    {items.map(({ path, label, icon }) => (
                      <SidebarMenuItem key={path}>
                        <SidebarMenuButton
                          tooltip={label}
                          isActive={pathname === path}
                          onClick={() => navigate(path)}
                          className="pl-4"
                        >
                          {icon === 'dashboard' ? (
                            <LayoutDashboard aria-hidden="true" />
                          ) : icon === 'clients' ? (
                            <Users aria-hidden="true" />
                          ) : icon === 'units' ? (
                            <Building2 aria-hidden="true" />
                          ) : icon === 'categories' ? (
                            <Tags aria-hidden="true" />
                          ) : (
                            <Icon name={icon === 'agenda' ? 'agenda-neutral' : icon} />
                          )}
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
                          <span className="truncate text-xs text-sidebar-foreground/60">
                            {owner ? 'Dono da rede' : 'Gestor'}
                          </span>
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
                              <span className="truncate text-xs text-muted-foreground">
                                {user.email}
                              </span>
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
                      <DropdownMenuItem onClick={() => setLogoutConfirm(true)} disabled={busy}>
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
              <SidebarTrigger className="-ml-1 md:hidden" />
              {user && <UnitSwitcherSlot guard={guarded} />}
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
                    <UnitGate
                      owner={owner}
                      allowWithoutUnit={pathname === '/units' || pathname === '/categories'}
                    >
                      {/* Páginas exclusivas do dono: reforço visual; a autorização real é do servidor. */}
                      {!owner && (pathname === '/units' || pathname === '/categories') ? (
                        <AccessDenied description="Esta área é exclusiva do dono da rede." />
                      ) : (
                        children
                      )}
                    </UnitGate>
                  </UserContext>
                </div>
              )}
              {(!user || concealed) && (
                <div className="grid min-h-[60dvh] place-items-center p-6">
                  <div
                    role="status"
                    className="grid max-w-md justify-items-center gap-3 rounded-2xl border bg-white px-8 py-10 text-center shadow-xs"
                  >
                    {offline ? (
                      <ServerOff className="size-8 text-muted-foreground" aria-hidden="true" />
                    ) : (
                      <LoaderCircle
                        className="size-8 animate-spin text-muted-foreground"
                        aria-hidden="true"
                      />
                    )}
                    <p className="text-lg font-semibold">
                      {offline ? 'Servidor indisponível' : message || 'Verificando sessão…'}
                    </p>
                    {offline && (
                      <p className="text-sm text-muted-foreground">
                        Não conseguimos falar com a API. Tentando novamente a cada 5 segundos; o
                        painel volta sozinho quando ela responder.
                      </p>
                    )}
                    {(offline || message) && (
                      <Button
                        type="button"
                        variant="outline"
                        className="mt-2 rounded-full!"
                        disabled={busy}
                        onClick={() => void verify()}
                      >
                        Tentar agora
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </SidebarInset>

          {logoutConfirm && (
            <PanelDialog
              confirm
              title="Sair do painel?"
              locked={busy}
              onClose={() => setLogoutConfirm(false)}
            >
              <p>Você precisará entrar novamente para acessar o painel.</p>
              <AlertDialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                  onClick={() => setLogoutConfirm(false)}
                >
                  Voltar
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="rounded-full"
                  disabled={busy}
                  onClick={() => {
                    setLogoutConfirm(false);
                    void logout();
                  }}
                >
                  Sair
                </Button>
              </AlertDialogFooter>
            </PanelDialog>
          )}

          {discardThen && (
            <PanelDialog
              confirm
              title="Descartar alterações?"
              locked={false}
              onClose={() => setDiscardThen(null)}
            >
              <p>As alterações não salvas serão perdidas.</p>
              <AlertDialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                  onClick={() => setDiscardThen(null)}
                >
                  Continuar editando
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="rounded-full"
                  onClick={() => {
                    document
                      .querySelectorAll<HTMLFormElement>('form[data-dirty="true"]')
                      .forEach((form) => {
                        form.reset();
                      });
                    discardThen();
                    setDiscardThen(null);
                  }}
                >
                  Descartar e sair
                </Button>
              </AlertDialogFooter>
            </PanelDialog>
          )}
          <Toaster />
        </SidebarProvider>
      </UnitProvider>
    </QueryProvider>
  );
}

/** O seletor lê e altera o contexto de unidade, que o shell apenas fornece. */
function UnitSwitcherSlot({ guard }: { guard: (action: () => void) => void }) {
  const { setUnitId } = useUnitState();

  return <UnitSwitcher onSelect={(unitId) => guard(() => setUnitId(unitId))} />;
}
