export type User = {
  id: string;
  email: string;
  name: string;
  phone: string;
  role: 'CLIENT' | 'MANAGER';
};
type Tokens = {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: string;
  expiresAt: string;
  user: User;
};
export type Snapshot = {
  status: 'loading' | 'authenticated' | 'anonymous' | 'error';
  user: User | null;
  message: string;
};
export type SecureStorage = {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
};
type Cache = { cancelQueries(): Promise<unknown>; clear(): void };
const KEY = 'barbearia.refresh';
const PENDING = 'barbearia.pendingLogout';
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}
export class SessionClient {
  private state: Snapshot = { status: 'loading', user: null, message: '' };
  private listeners = new Set<() => void>();
  private epoch = 0;
  private refreshToken: string | null = null;
  private accessToken: string | null = null;
  private renewing: Promise<void> | null = null;
  private writes: Promise<void> = Promise.resolve();
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(
    private base: string,
    private storage: SecureStorage,
    private cache: Cache,
    private send: typeof fetch = fetch,
  ) {}
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private emit(status: Snapshot['status'], user: User | null = null, message = '') {
    this.state = { status, user, message };
    this.listeners.forEach((fn) => {
      fn();
    });
  }
  private write(action: () => Promise<void>) {
    const next = this.writes.then(action);
    this.writes = next.catch(() => {});
    return next;
  }
  private async raw<T>(
    path: string,
    body?: unknown,
    method = 'POST',
    access?: string,
    headers: Record<string, string> = {},
  ): Promise<T> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const res = await this.send(`${this.base}${path}`, {
        method,
        signal: controller.signal,
        credentials: 'omit',
        headers: {
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(access ? { Authorization: `Bearer ${access}` } : {}),
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const data = await res.json().catch(() => {
        if (res.ok)
          throw new ApiError(
            0,
            'Resposta interrompida. Recupere a tentativa antes de enviar outra.',
          );

        return {};
      });
      if (!res.ok)
        throw new ApiError(
          res.status,
          typeof data.message === 'string' ? data.message : 'Não foi possível concluir.',
          data,
        );
      return data;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(0, 'Sem conexão com o servidor. Tente novamente.');
    } finally {
      clearTimeout(timeout);
    }
  }
  async publicRequest<T>(path: string, body: unknown): Promise<T> {
    return this.raw<T>(path, body);
  }
  private async install(tokens: Tokens, version: number) {
    if (version !== this.epoch) {
      await this.retire(tokens.refreshToken);
      return;
    }
    if (tokens.user.role !== 'CLIENT') throw new ApiError(403, 'Use uma conta de cliente no app.');
    await this.write(async () => {
      if (version === this.epoch) await this.storage.setItemAsync(KEY, tokens.refreshToken);
    });
    if (version !== this.epoch) {
      await this.retire(tokens.refreshToken);
      return;
    }
    this.accessToken = tokens.accessToken;
    this.refreshToken = tokens.refreshToken;
    this.emit('authenticated', tokens.user);
    clearTimeout(this.timer);
    this.timer = setTimeout(
      () => {
        void this.renew().catch(() => {});
      },
      Math.max(1000, Date.parse(tokens.accessExpiresAt) - Date.now()),
    );
  }
  async restore() {
    const version = ++this.epoch;
    this.emit('loading');
    try {
      await this.flushPending();
      const value = await this.storage.getItemAsync(KEY);
      if (version !== this.epoch) return;
      this.refreshToken = value;
      if (!value) {
        this.emit('anonymous');
        return;
      }
      await this.renew();
    } catch (error) {
      if (version === this.epoch && this.getSnapshot().status !== 'anonymous')
        this.emit(
          'error',
          null,
          error instanceof Error ? error.message : 'Falha ao restaurar sessão.',
        );
    }
  }
  async login(email: string, password: string) {
    const version = ++this.epoch;
    clearTimeout(this.timer);
    await this.cache.cancelQueries();
    this.cache.clear();
    this.accessToken = null;
    this.refreshToken = null;
    this.emit('loading');
    try {
      await this.flushPending();
      await this.write(async () => {
        await this.storage.deleteItemAsync(KEY);
        await this.storage.deleteItemAsync('barbearia.pendingAppointmentChange');
        await this.storage.deleteItemAsync('barbearia.pendingAppointment');
      });
      const tokens = await this.raw<Tokens>('/auth/login', { email, password });
      await this.install(tokens, version);
    } catch (error) {
      if (version === this.epoch) this.emit('anonymous');
      throw error;
    }
  }
  private renew(): Promise<void> {
    if (this.renewing) return this.renewing;
    const version = this.epoch;
    const refreshToken = this.refreshToken;
    // Renewal keeps the current authenticated screen mounted and its form in memory.
    this.renewing = (async () => {
      if (!refreshToken) throw new ApiError(401, 'Entre novamente.');
      try {
        const value = await this.raw<Tokens>('/auth/refresh', { refreshToken });
        if (version !== this.epoch) {
          await this.retire(value.refreshToken);
          return;
        }
        await this.install(value, version);
      } catch (error) {
        if (version === this.epoch) {
          if (error instanceof ApiError && [400, 401, 403].includes(error.status))
            await this.forget('Sessão expirada. Entre novamente.');
          else
            this.emit('error', null, error instanceof Error ? error.message : 'Falha de conexão.');
        }
        throw error;
      }
    })().finally(() => {
      this.renewing = null;
    });
    return this.renewing;
  }
  private async forget(message = '', pendingToken?: string) {
    this.epoch++;
    clearTimeout(this.timer);
    this.accessToken = null;
    this.refreshToken = null;
    this.emit('anonymous', null, message);
    await this.cache.cancelQueries();
    this.cache.clear();
    await this.write(async () => {
      if (pendingToken) await this.queueRevocation(pendingToken);
      await this.storage.deleteItemAsync(KEY);
      await this.storage.deleteItemAsync('barbearia.pendingAppointmentChange');
      await this.storage.deleteItemAsync('barbearia.pendingAppointment');
    });
  }
  async request<T>(
    path: string,
    body?: unknown,
    method = 'GET',
    headers: Record<string, string> = {},
  ): Promise<T> {
    const version = this.epoch;
    try {
      let result: T;
      try {
        result = await this.raw<T>(path, body, method, this.accessToken ?? undefined, headers);
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 401 || version !== this.epoch)
          throw error;
        await this.renew();
        if (version !== this.epoch) throw new ApiError(401, 'Sessão encerrada.');
        result = await this.raw<T>(path, body, method, this.accessToken ?? undefined, headers);
      }
      if (version !== this.epoch)
        throw new ApiError(401, 'Resposta de uma sessão anterior descartada.');
      return result;
    } catch (error) {
      if (version === this.epoch && error instanceof ApiError && error.status === 401)
        await this.forget('Sessão expirada. Entre novamente.');
      throw error;
    }
  }
  async updateProfile(name: string, phone: string) {
    const version = this.epoch;
    const user = await this.request<User>('/auth/me', { name, phone }, 'PATCH');
    if (version === this.epoch) this.emit('authenticated', user);
  }
  async logout() {
    const refreshToken = this.refreshToken ?? (await this.storage.getItemAsync(KEY));
    const version = this.epoch + 1;
    await this.forget('', refreshToken ?? undefined);
    if (!refreshToken) return;
    try {
      await this.flushPending();
    } catch {
      if (version === this.epoch)
        this.emit(
          'anonymous',
          null,
          'Você saiu deste aparelho. Sem conexão para encerrar no servidor; tentaremos novamente ao entrar.',
        );
    }
  }
  private async queueRevocation(refreshToken: string) {
    const pending: string[] = JSON.parse((await this.storage.getItemAsync(PENDING)) ?? '[]');
    await this.storage.setItemAsync(
      PENDING,
      JSON.stringify([...new Set([...pending, refreshToken])]),
    );
  }
  private async retire(refreshToken: string) {
    await this.write(() => this.queueRevocation(refreshToken));
    await this.flushPending().catch(() => {});
  }
  private async flushPending() {
    const pending: string[] = JSON.parse((await this.storage.getItemAsync(PENDING)) ?? '[]');
    for (const refreshToken of pending) {
      await this.raw('/auth/logout', { refreshToken });
      await this.write(async () => {
        const remaining: string[] = JSON.parse((await this.storage.getItemAsync(PENDING)) ?? '[]');
        await this.storage.setItemAsync(
          PENDING,
          JSON.stringify(remaining.filter((t) => t !== refreshToken)),
        );
      });
    }
  }
  async revalidate() {
    if (this.state.status !== 'authenticated') return;
    const version = this.epoch;
    try {
      const user = await this.request<User>('/auth/me');
      if (version === this.epoch) this.emit('authenticated', user);
    } catch (error) {
      if (version === this.epoch && this.getSnapshot().status !== 'anonymous')
        this.emit(
          'error',
          null,
          error instanceof Error ? error.message : 'Falha ao verificar sessão.',
        );
    }
  }
  dispose() {
    clearTimeout(this.timer);
  }
}
