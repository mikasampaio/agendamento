export const keys = {
  policy: () => ['policy'] as const,
  agenda: (filters: { date: string; page: number; professionalId: string; status: string }) =>
    ['agenda', filters] as const,
  attention: (page: number) => ['attention', page] as const,
  professionals: () => ['professionals'] as const,
  catalog: () => ['catalog'] as const,
  availability: (professionalId: string) => ['availability', professionalId] as const,
  appointment: (id: string) => ['appointment', id] as const,
  appointmentSlots: (appointmentId: string, date: string) =>
    ['appointment', appointmentId, 'slots', date] as const,
} as const;
