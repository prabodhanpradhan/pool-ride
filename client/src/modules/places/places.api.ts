import { apiRequest } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';

export type Place = components['schemas']['Place'];
export type PlaceSearchResponse = components['schemas']['PlaceSearchResponse'];

export const placesApi = {
  search: (q: string, signal?: AbortSignal) => {
    const params = new URLSearchParams({ q });
    return apiRequest<PlaceSearchResponse>(`/places/autocomplete?${params}`, { signal });
  },

  reverse: (lat: number, lon: number, signal?: AbortSignal) => {
    const params = new URLSearchParams({ lat: String(lat), lon: String(lon) });
    return apiRequest<Place>(`/places/reverse?${params}`, { signal });
  },
};
