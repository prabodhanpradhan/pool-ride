/** A locality as returned by the API. Matches the Place schema in openapi/openapi.yaml. */
export type Place = {
  id: string;
  name: string;
  displayName: string;
  placeType: string;
  locality: string | null;
  district: string | null;
  city: string | null;
  state: string | null;
  country: string;
  countryCode: string;
  latitude: number;
  longitude: number;
};

export type SearchPlacesQuery = {
  q: string;
  lat?: number;
  lon?: number;
  limit: number;
};

export type ReversePlaceQuery = {
  lat: number;
  lon: number;
};

/**
 * Contract between the places service and any data source (Photon today, a self-hosted
 * instance or a paid provider later). Implementations must return only localities.
 */
export interface PlacesProvider {
  search(query: SearchPlacesQuery): Promise<Place[]>;
  reverse(query: ReversePlaceQuery): Promise<Place | null>;
}
