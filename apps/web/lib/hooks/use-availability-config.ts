import { useQuery } from '@tanstack/react-query';
import { type AvailabilityConfiguration, availabilityRequest } from '../catalog';
import { keys } from '../query-keys';

export function useAvailabilityConfig(professionalId: string) {
  return useQuery({
    queryKey: keys.availability(professionalId),
    queryFn: () => availabilityRequest<AvailabilityConfiguration>(professionalId),
    enabled: !!professionalId,
    staleTime: 5 * 60_000,
  });
}
