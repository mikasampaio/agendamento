export type User = {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: 'CLIENT' | 'MANAGER';
};
const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}
async function send<T>(
  path: string,
  body?: unknown,
  method = 'POST',
  headers: Record<string, string> = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      method,
      credentials: 'include',
      cache: 'no-store',
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Sem conexão com o servidor. Tente novamente.');
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new ApiError(
      response.status,
      typeof data.message === 'string' ? data.message : 'Não foi possível concluir a solicitação.',
      data,
    );
  return data;
}
export async function api<T>(
  path: string,
  body?: unknown,
  method = 'POST',
  headers: Record<string, string> = {},
): Promise<T> {
  const operation = async (): Promise<T> => {
    if (path === '/auth/web/refresh') {
      // Another tab may have renewed while this tab waited for the browser lock.
      try {
        await send<User>('/management/me', undefined, 'GET');
        return {} as T;
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401) throw error;
      }
    }
    return send<T>(path, body, method, headers);
  };
  if (path.startsWith('/auth/web/') && typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request('barbearia-session', operation);
  }
  return operation();
}
let renewal: Promise<unknown> | null = null;
export async function manager(): Promise<User> {
  try {
    return await api<User>('/management/me', undefined, 'GET');
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    renewal ??= api('/auth/web/refresh').finally(() => {
      renewal = null;
    });
    await renewal;
    return api<User>('/management/me', undefined, 'GET');
  }
}

export function signalSessionChange() {
  // Metadata only: no credentials or profile is persisted in Web Storage.
  localStorage.setItem('barbearia.sessionChanged', `${Date.now()}-${Math.random()}`);
}
