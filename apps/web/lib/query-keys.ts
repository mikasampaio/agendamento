/** Chaves por unidade: trocar a unidade selecionada consulta os dados dela. */
export const keys = {
  policy: (unitId: number) => ['policy', unitId] as const,
  agenda: (filters: {
    unitId: number;
    date: string;
    page: number;
    professionalId: string;
    status: string;
  }) => ['agenda', filters] as const,
  attention: (unitId: number, page: number) => ['attention', unitId, page] as const,
  professionals: (unitId: number) => ['professionals', unitId] as const,
  catalog: (unitId: number) => ['catalog', unitId] as const,
  categories: () => ['categories'] as const,
  availability: (professionalId: string) => ['availability', professionalId] as const,
  appointment: (id: string) => ['appointment', id] as const,
  appointmentSlots: (appointmentId: string, date: string) =>
    ['appointment', appointmentId, 'slots', date] as const,
  overview: (unitId: number) => ['overview', unitId] as const,
  clients: (search: string, page: number) => ['clients', search, page] as const,
  client: (id: string) => ['client', id] as const,
  units: () => ['units'] as const,
  unitManagers: (unitId: number) => ['units', unitId, 'managers'] as const,
  managerAccounts: () => ['manager-accounts'] as const,
} as const;
