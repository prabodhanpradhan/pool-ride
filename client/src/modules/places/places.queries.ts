import { useQuery } from '@tanstack/react-query';
import { useDebouncedValue } from '../../lib/hooks/use-debounced-value';
import { placesApi } from './places.api';

export const placesKeys = {
  all: ['places'] as const,
  search: (q: string) => [...placesKeys.all, 'search', q] as const,
};

/** Searches localities for the typed text. Waits for a pause in typing before calling the API. */
export function usePlaceSearch(input: string) {
  const query = useDebouncedValue(input.trim(), 300);

  return useQuery({
    queryKey: placesKeys.search(query),
    queryFn: ({ signal }) => placesApi.search(query, signal),
    enabled: query.length >= 2,
    staleTime: 5 * 60_000,
  });
}
