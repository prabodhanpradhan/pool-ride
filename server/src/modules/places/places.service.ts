import { NotFoundError } from '../../lib/errors.js';
import { TtlCache } from './places.cache.js';
import type { Place, PlacesProvider, ReversePlaceQuery, SearchPlacesQuery } from './places.types.js';

export type PlacesServiceOptions = {
  cacheTtlSeconds: number;
};

/** Coordinates are rounded to about 100 m so nearby searches share cache entries. */
const COORDINATE_PRECISION = 3;

export class PlacesService {
  private readonly searchCache: TtlCache<Place[]>;
  private readonly reverseCache: TtlCache<Place | null>;

  constructor(
    private readonly provider: PlacesProvider,
    options: PlacesServiceOptions,
  ) {
    const ttlMs = options.cacheTtlSeconds * 1000;
    this.searchCache = new TtlCache<Place[]>(ttlMs);
    this.reverseCache = new TtlCache<Place | null>(ttlMs);
  }

  async search(query: SearchPlacesQuery): Promise<Place[]> {
    const key = JSON.stringify([
      query.q.trim().toLowerCase(),
      query.limit,
      roundOrNull(query.lat),
      roundOrNull(query.lon),
    ]);

    const cached = this.searchCache.get(key);
    if (cached) return cached;

    const results = await this.provider.search({ ...query, q: query.q.trim() });
    this.searchCache.set(key, results);
    return results;
  }

  async reverse(query: ReversePlaceQuery): Promise<Place> {
    const key = JSON.stringify([round(query.lat), round(query.lon)]);

    let place = this.reverseCache.get(key);
    if (place === undefined) {
      place = await this.provider.reverse(query);
      this.reverseCache.set(key, place);
    }

    if (!place) {
      throw new NotFoundError('No locality found near this location');
    }
    return place;
  }
}

function round(value: number): number {
  return Number(value.toFixed(COORDINATE_PRECISION));
}

function roundOrNull(value: number | undefined): number | null {
  return value === undefined ? null : round(value);
}
