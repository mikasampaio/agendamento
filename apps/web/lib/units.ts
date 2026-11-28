import { ApiError, api, manager } from './api';
import type { EstablishmentInput } from './catalog';

/** Unidade da rede vista pelo painel (todas para o dono; atribuídas para o gestor). */
export type Unit = {
  id: number;
  name: string;
  address: string;
  phone: string;
  timezone: string;
  active: boolean;
};
export type ManagerAccount = { id: string; name: string; email: string };
export type UnitInput = EstablishmentInput & { timezone: string };

/** Chamada a `/management/*` com uma renovação de sessão em 401, como `catalogRequest`. */
export async function managementRequest<T>(
  path: string,
  body?: unknown,
  method = 'GET',
): Promise<T> {
  try {
    return await api<T>(`/management/${path}`, body, method);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;

    await manager();

    return api<T>(`/management/${path}`, body, method);
  }
}

/** Acrescenta `unitId` às rotas que listam ou criam dados de uma unidade. */
export const withUnit = (path: string, unitId: number) =>
  `${path}${path.includes('?') ? '&' : '?'}unitId=${unitId}`;
