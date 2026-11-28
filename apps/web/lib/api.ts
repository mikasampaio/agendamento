export type User = {
  id: string;
  name: string;
  phone: string;
  email: string;
  role: 'CLIENT' | 'MANAGER' | 'OWNER';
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
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);

  try {
    const response = await fetch(`${base}${path}`, {
      method,
      signal: controller.signal,
      credentials: 'include',
      cache: 'no-store',
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    // 204 não tem corpo: é sucesso completo, não resposta interrompida.
    if (response.status === 204) return null as T;

    const data = await response.json().catch(() => {
      if (response.ok)
        throw new ApiError(0, 'Resposta interrompida. Recupere a tentativa antes de enviar outra.');

      return {};
    });

    if (!response.ok)
      throw new ApiError(
        response.status,
        typeof data.message === 'string'
          ? data.message
          : 'Não foi possível concluir a solicitação.',
        data,
      );

    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    throw new ApiError(
      0,
      'Sem conexão ou tempo esgotado. O resultado pode ser incerto; recupere a tentativa.',
    );
  } finally {
    clearTimeout(timeout);
  }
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

export function isSessionError(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    [401, 403].includes(error.status) &&
    !(
      typeof error.details === 'object' &&
      error.details !== null &&
      'code' in error.details &&
      error.details.code === 'DEMO_READ_ONLY'
    )
  );
}
