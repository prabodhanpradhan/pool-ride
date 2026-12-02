import { ServiceUnavailableError } from '../../../lib/errors.js';
import type { Place, PlacesProvider, ReversePlaceQuery, SearchPlacesQuery } from '../places.types.js';

/**
 * OpenStreetMap place tags treated as localities. Shops, stations, bus stops and other
 * points of interest are excluded, which is what keeps results to real places.
 */
export const LOCALITY_OSM_TAGS = [
  'place:city',
  'place:town',
  'place:village',
  'place:hamlet',
  'place:suburb',
  'place:neighbourhood',
  'place:locality',
] as const;

const COUNTRY_CODE = 'IN';

export type PhotonOptions = {
  baseUrl: string;
  userAgent: string;
  timeoutMs: number;
  /** Injectable for tests. Defaults to the global fetch. */
  fetchImpl?: typeof fetch;
};

type PhotonProperties = {
  osm_type?: string;
  osm_id?: number;
  osm_key?: string;
  osm_value?: string;
  name?: string;
  locality?: string;
  district?: string;
  city?: string;
  state?: string;
  country?: string;
  countrycode?: string;
};

export type PhotonFeature = {
  type?: string;
  geometry: { type?: string; coordinates: [number, number] };
  properties: PhotonProperties;
};

export type PhotonResponse = { type?: string; features: PhotonFeature[] };

/**
 * Place data from Photon (https://photon.komoot.io or a self-hosted instance).
 * Built on OpenStreetMap data, so it needs no API key.
 */
export class PhotonProvider implements PlacesProvider {
  private readonly fetchImpl: typeof fetch;

  constructor(private readonly options: PhotonOptions) {
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async search(query: SearchPlacesQuery): Promise<Place[]> {
    const url = this.buildUrl('/api');
    url.searchParams.set('q', query.q);
    url.searchParams.set('limit', String(query.limit));
    url.searchParams.set('countrycode', COUNTRY_CODE);
    for (const tag of LOCALITY_OSM_TAGS) {
      url.searchParams.append('osm_tag', tag);
    }
    if (query.lat !== undefined && query.lon !== undefined) {
      url.searchParams.set('lat', String(query.lat));
      url.searchParams.set('lon', String(query.lon));
    }

    const body = await this.get(url);
    return toPlaces(body);
  }

  async reverse(query: ReversePlaceQuery): Promise<Place | null> {
    const url = this.buildUrl('/reverse');
    url.searchParams.set('lat', String(query.lat));
    url.searchParams.set('lon', String(query.lon));
    for (const tag of LOCALITY_OSM_TAGS) {
      url.searchParams.append('osm_tag', tag);
    }

    const body = await this.get(url);
    return toPlaces(body)[0] ?? null;
  }

  private buildUrl(path: string): URL {
    return new URL(path, this.options.baseUrl);
  }

  private async get(url: URL): Promise<PhotonResponse> {
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': this.options.userAgent,
        },
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
    } catch {
      throw new ServiceUnavailableError('Place search is temporarily unavailable');
    }

    if (!response.ok) {
      throw new ServiceUnavailableError('Place search is temporarily unavailable');
    }

    return (await response.json()) as PhotonResponse;
  }
}

/** Converts Photon features to Place objects, dropping anything that is not a named locality in a known country. */
export function toPlaces(body: PhotonResponse): Place[] {
  const places: Place[] = [];
  for (const feature of body.features ?? []) {
    const place = toPlace(feature);
    if (place) places.push(place);
  }
  return places;
}

function toPlace(feature: PhotonFeature): Place | null {
  const props = feature.properties;
  if (props.osm_key !== 'place' || !props.osm_value) return null;
  if (!props.name || !props.country || !props.countrycode) return null;

  const [longitude, latitude] = feature.geometry.coordinates;
  const name = props.name;

  return {
    id: `${props.osm_type ?? 'X'}${props.osm_id ?? ''}`,
    name,
    displayName: buildDisplayName([name, props.locality, props.district, props.city, props.state, props.country]),
    placeType: props.osm_value,
    locality: props.locality ?? null,
    district: props.district ?? null,
    city: props.city ?? null,
    state: props.state ?? null,
    country: props.country,
    countryCode: props.countrycode,
    latitude,
    longitude,
  };
}

/** Joins the most specific to the broadest area, without repeating a name. */
function buildDisplayName(parts: Array<string | undefined>): string {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of parts) {
    if (!part || seen.has(part)) continue;
    seen.add(part);
    result.push(part);
  }
  return result.join(', ');
}
