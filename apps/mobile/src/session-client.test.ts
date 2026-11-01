import assert from 'node:assert/strict';
import { test } from 'node:test';
import { QueryClient } from '@tanstack/react-query';
import { type SecureStorage, SessionClient } from './session-client';

function fixture(
  handler: (path: string, body: Record<string, string>) => Response | Promise<Response>,
) {
  const items = new Map<string, string>();
  const storage: SecureStorage = {
    getItemAsync: async (k) => items.get(k) ?? null,
    setItemAsync: async (k, v) => {
      items.set(k, v);
    },
    deleteItemAsync: async (k) => {
      items.delete(k);
    },
  };
  const cache = new QueryClient();
  const client = new SessionClient('http://local', storage, cache, (async (url, options) =>
    handler(
      String(url).replace('http://local', ''),
      options?.body ? JSON.parse(String(options.body)) : {},
    )) as typeof fetch);
  return { client, cache, items };
}
const user = (id: string) => ({
  id,
  name: id,
  phone: '11999990000',
  email: `${id}@local.test`,
  role: 'CLIENT' as const,
});
const tokens = (id: string) => ({
  user: user(id),
  accessToken: `access-${id}`,
  refreshToken: `refresh-${id}`,
  accessExpiresAt: new Date(Date.now() + 900000).toISOString(),
  expiresAt: new Date(Date.now() + 604800000).toISOString(),
});
const json = (value: unknown, status = 200) => Response.json(value, { status });
test('logout limpa credenciais/cache e descarta resposta privada atrasada antes de outra conta', async () => {
  let release!: (res: Response) => void;
  const f = fixture((path, body) => {
    if (path === '/auth/login') return json(tokens(body.email));
    if (path === '/auth/me')
      return new Promise((resolve) => {
        release = resolve;
      });
    return json({});
  });
  try {
    await f.client.login('ana', 'senha');
    f.cache.setQueryData(['profile'], user('ana'));
    f.items.set(
      'barbearia.pendingAppointmentChange',
      JSON.stringify({ id: 'reservation-ana', key: 'key-ana', action: 'cancel', body: {} }),
    );
    f.items.set('barbearia.pendingAppointment', JSON.stringify({ key: 'old-key', request: {} }));
    const late = f.client.request('/auth/me');
    const rejected = assert.rejects(late, /sessão anterior/);
    await f.client.logout();
    assert.equal(f.items.has('barbearia.refresh'), false);
    assert.equal(f.items.has('barbearia.pendingAppointmentChange'), false);
    assert.equal(f.items.has('barbearia.pendingAppointment'), false);
    assert.equal(f.cache.getQueryData(['profile']), undefined);
    assert.equal(f.client.getSnapshot().user, null);
    await f.client.login('bia', 'senha');
    release(json(user('ana')));
    await rejected;
    assert.equal(f.client.getSnapshot().user?.id, 'bia');
    assert.ok(!f.items.get('barbearia.refresh')?.includes('ana'));
  } finally {
    f.client.dispose();
    f.cache.clear();
  }
});
test('restauração com refresh expirado remove dados e exige login', async () => {
  const f = fixture(() => json({ message: 'Sessão expirada' }, 401));
  f.items.set('barbearia.refresh', 'refresh-expirado');
  f.cache.setQueryData(['profile'], user('ana'));
  try {
    await f.client.restore();
    assert.equal(f.client.getSnapshot().status, 'anonymous');
    assert.equal(f.client.getSnapshot().user, null);
    assert.equal(f.items.has('barbearia.refresh'), false);
    assert.equal(f.cache.getQueryData(['profile']), undefined);
  } finally {
    f.client.dispose();
    f.cache.clear();
  }
});
test('renova uma única vez para chamadas simultâneas e persiste apenas refresh', async () => {
  let renewals = 0;
  let calls = 0;
  const f = fixture(async (path) => {
    if (path === '/auth/login') return json(tokens('ana'));
    if (path === '/auth/refresh') {
      renewals++;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return json(tokens('ana'));
    }
    calls++;
    return calls <= 2 ? json({}, 401) : json(user('ana'));
  });
  try {
    await f.client.login('ana', 'senha');
    await Promise.all([f.client.request('/auth/me'), f.client.request('/auth/me')]);
    assert.equal(renewals, 1);
    assert.equal(f.items.get('barbearia.refresh'), 'refresh-ana');
    assert.ok(!JSON.stringify([...f.items]).includes('access-ana'));
  } finally {
    f.client.dispose();
    f.cache.clear();
  }
});
test('logout offline oculta dados e guarda revogação pendente no armazenamento seguro', async () => {
  let offline = false;
  const f = fixture((path) => {
    if (path === '/auth/login') return json(tokens('ana'));
    if (offline) throw new Error('offline');
    return json({});
  });
  try {
    await f.client.login('ana', 'senha');
    offline = true;
    await f.client.logout();
    assert.equal(f.client.getSnapshot().user, null);
    assert.equal(f.items.has('barbearia.refresh'), false);
    assert.ok(f.items.get('barbearia.pendingLogout')?.includes('refresh-ana'));
    offline = false;
    await f.client.restore();
    assert.equal(f.items.get('barbearia.pendingLogout'), '[]');
    assert.equal(f.client.getSnapshot().status, 'anonymous');
  } finally {
    f.client.dispose();
    f.cache.clear();
  }
});
test('login atrasado após logout não restaura sessão e revoga o token criado', async () => {
  let release!: (res: Response) => void;
  let revoked = '';
  const f = fixture((path, body) => {
    if (path === '/auth/login')
      return new Promise((resolve) => {
        release = resolve;
      });
    if (path === '/auth/logout') revoked = body.refreshToken;
    return json({});
  });
  try {
    const loggingIn = f.client.login('ana', 'senha');
    await new Promise((resolve) => setTimeout(resolve, 0));
    await f.client.logout();
    release(json(tokens('ana')));
    await loggingIn;
    assert.equal(f.client.getSnapshot().user, null);
    assert.equal(f.items.has('barbearia.refresh'), false);
    assert.equal(revoked, 'refresh-ana');
  } finally {
    f.client.dispose();
    f.cache.clear();
  }
});

test('JSON de sucesso interrompido é resultado incerto, não um objeto vazio', async () => {
  const f = fixture((path) =>
    path === '/auth/login' ? json(tokens('ana')) : new Response('{"id":', { status: 201 }),
  );
  try {
    await f.client.login('ana', 'senha');
    await assert.rejects(
      f.client.request('/appointments', {}, 'POST'),
      (error: unknown) => error instanceof Error && 'status' in error && error.status === 0,
    );
  } finally {
    f.client.dispose();
    f.cache.clear();
  }
});

test('renovação mantém a tela autenticada e revalidação expirada permanece anônima', async () => {
  let expire = false;
  let first = true;
  const f = fixture((path) => {
    if (path === '/auth/login') return json(tokens('ana'));
    if (path === '/auth/refresh') return expire ? json({}, 401) : json(tokens('ana'));
    if (first || expire) {
      first = false;
      return json({}, 401);
    }

    return json(user('ana'));
  });
  try {
    await f.client.login('ana', 'senha');
    const states: string[] = [];
    const stop = f.client.subscribe(() => {
      states.push(f.client.getSnapshot().status);
    });
    await f.client.request('/auth/me');
    assert.equal(states.includes('loading'), false);
    expire = true;
    await f.client.revalidate();
    assert.equal(f.client.getSnapshot().status, 'anonymous');
    assert.equal(f.client.getSnapshot().user, null);
    stop();
  } finally {
    f.client.dispose();
    f.cache.clear();
  }
});
