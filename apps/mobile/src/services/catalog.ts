export type Establishment = { name: string; address: string; phone: string; timezone: string };
/** Promoção vigente ou agendada: datas civis no fuso da barbearia, ambas inclusivas. */
export type Promotion = {
  kind: 'PERCENT' | 'AMOUNT';
  value: number;
  startDate: string;
  endDate: string;
};
export type Service = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  durationMinutes: number;
  categoryId: string | null;
  promotions: Promotion[];
};
/** `GET /catalog/categories`: categorias ativas com ao menos um serviço ativo na unidade. */
export type Category = { id: string; name: string };
/** Preço calculado pela API para atendimentos numa data (promoção incluída). */
export type Pricing = {
  listPriceCents: number;
  discountCents: number;
  priceCents: number;
  promotion: Promotion | null;
};
export type Professional = { id: string; name: string; bio: string };
/** `GET /catalog/professionals`: ativos com ao menos um serviço reservável. */
export type ProfessionalSummary = Professional & { serviceIds: string[] };
/** `GET /catalog/professionals/:id`: perfil com os serviços reserváveis. */
export type ProfessionalProfile = Professional & { services: Service[] };
export type Selection = { service: Service; professional: Professional };
export type AvailabilityPolicy = {
  timezone: string;
  minimumAdvanceMinutes: number;
  maximumAdvanceDays: number;
  today: string;
  maximumDate: string;
};
export type Availability = {
  date: string;
  timezone: string;
  serviceId: string;
  professionalId: string;
  durationMinutes: number;
  pricing: Pricing | null;
  slots: { startAt: string; endAt: string; localTime: string }[];
};

async function publicGet<T>(prefix: string, path: string, signal?: AbortSignal): Promise<T> {
  const base = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3001';
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, 10_000);
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) abort();

  try {
    // Sem `cache: 'no-store'`: o whatwg-fetch do RN acrescenta `?_=<ts>` nesse modo, e a validação
    // estrita de `slots` recusa a chave extra. A atualização de disponibilidade vem do TanStack Query.
    const response = await fetch(`${base}/${prefix}/${path}`, { signal: controller.signal });
    const body = await response.json().catch(() => {
      if (response.ok) throw new Error('Resposta incompleta. Tente atualizar novamente.');

      return {};
    });

    if (!response.ok)
      throw new Error(
        typeof body.message === 'string' ? body.message : 'Não foi possível consultar os dados.',
      );

    return body;
  } catch (error) {
    if (controller.signal.aborted || error instanceof TypeError)
      throw new Error('Sem conexão ou tempo esgotado. Tente atualizar novamente.');

    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
}

export function publicRequest<T>(path: string, signal?: AbortSignal): Promise<T> {
  return publicGet<T>('catalog', path, signal);
}

export function availabilityRequest<T>(path: string, signal?: AbortSignal): Promise<T> {
  return publicGet<T>('availability', path, signal);
}

/** Dados da Home e da Busca: serviços, profissionais, categorias e política da unidade. */
export async function getHome(unitId: number, signal?: AbortSignal) {
  const [services, professionals, categories, policy] = await Promise.all([
    publicRequest<Service[]>(`services?unitId=${unitId}`, signal),
    publicRequest<ProfessionalSummary[]>(`professionals?unitId=${unitId}`, signal),
    publicRequest<Category[]>(`categories?unitId=${unitId}`, signal),
    availabilityRequest<AvailabilityPolicy>(`policy?unitId=${unitId}`, signal),
  ]);

  return { services, professionals, categories, policy };
}

/** Dados da tela de serviço: o serviço, quem o atende e a política de agenda da unidade. */
export async function getServiceDetails(unitId: number, serviceId: string, signal?: AbortSignal) {
  const [service, professionals, policy] = await Promise.all([
    publicRequest<Service>(`services/${serviceId}`, signal),
    publicRequest<Professional[]>(`services/${serviceId}/professionals`, signal),
    availabilityRequest<AvailabilityPolicy>(`policy?unitId=${unitId}`, signal),
  ]);

  return { service, professionals, policy };
}

/** Política de agenda (hoje e data máxima) da unidade, no fuso dela. */
export function getPolicy(unitId: number, signal?: AbortSignal) {
  return availabilityRequest<AvailabilityPolicy>(`policy?unitId=${unitId}`, signal);
}

/** Horários livres de um profissional para o serviço numa data civil da unidade. */
export function getSlots(
  params: { serviceId: string; professionalId: string; date: string },
  signal?: AbortSignal,
) {
  const query = Object.entries(params)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');

  return availabilityRequest<Availability>(`slots?${query}`, signal);
}

/** Lista de profissionais da unidade com os serviços (para preço a partir de) e a política. */
export async function getProfessionals(unitId: number, signal?: AbortSignal) {
  const [professionals, services, policy] = await Promise.all([
    publicRequest<ProfessionalSummary[]>(`professionals?unitId=${unitId}`, signal),
    publicRequest<Service[]>(`services?unitId=${unitId}`, signal),
    availabilityRequest<AvailabilityPolicy>(`policy?unitId=${unitId}`, signal),
  ]);

  return { professionals, services, policy };
}

/** Expediente semanal público do profissional (fuso da unidade); dias sem intervalos = fechado. */
export type ProfessionalSchedule = {
  openNow: boolean;
  weekly: { weekday: number; intervals: { start: string; end: string }[] }[];
};

/** Expediente semanal do profissional (para desabilitar no seletor os dias em que ele não atende). */
export const getProfessionalSchedule = (professionalId: string, signal?: AbortSignal) =>
  availabilityRequest<ProfessionalSchedule>(`professionals/${professionalId}/schedule`, signal);

/** Dados da tela de perfil: profissional, política de agenda e expediente semanal da unidade. */
export async function getProfessionalDetails(
  unitId: number,
  professionalId: string,
  signal?: AbortSignal,
) {
  const [professional, policy, schedule] = await Promise.all([
    publicRequest<ProfessionalProfile>(`professionals/${professionalId}`, signal),
    availabilityRequest<AvailabilityPolicy>(`policy?unitId=${unitId}`, signal),
    availabilityRequest<ProfessionalSchedule>(`professionals/${professionalId}/schedule`, signal),
  ]);

  return { professional, policy, schedule };
}

export const money = (cents: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

export const demoStatus = (signal?: AbortSignal) =>
  publicGet<{ readOnly: boolean }>('demo', 'status', signal);
