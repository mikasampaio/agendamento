import { useQuery } from '@tanstack/react-query';
import { availabilityRequest, type AvailabilityConfiguration } from '../catalog';
import { keys } from '../query-keys';

export function useAvailabilityConfig(professionalId: string) {
  return useQuery({
    queryKey: keys.availability(professionalId),
    queryFn: () => availabilityRequest<AvailabilityConfiguration>(professionalId),
    enabled: !!professionalId,
    staleTime: 5 * 60_000,
  });
}
