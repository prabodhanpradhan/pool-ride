import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildApp } from '../../app.js';
import { loadEnv } from '../../config/env.js';
import { ServiceUnavailableError } from '../../lib/errors.js';
import { TtlCache } from './places.cache.js';
import {
  LOCALITY_OSM_TAGS,
  PhotonProvider,
  toPlaces,
  type PhotonFeature,
  type PhotonResponse,
} from './providers/photon.provider.js';
import { PlacesService } from './places.service.js';
import type { Place, PlacesProvider } from './places.types.js';

const whitefield: PhotonFeature = {
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [77.75, 12.97] },
  properties: {
    osm_type: 'N',
    osm_id: 42,
    osm_key: 'place',
    osm_value: 'suburb',
    name: 'Whitefield',
    district: 'Bangalore East',
    state: 'Karnataka',
    country: 'India',
    countrycode: 'IN',
  },
};

const busStop: PhotonFeature = {
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [77.76, 12.98] },
  properties: {
    osm_type: 'N',
    osm_id: 7,
    osm_key: 'highway',
    osm_value: 'bus_stop',
    name: 'Whitefield',
    country: 'India',
    countrycode: 'IN',
  },
};

const unnamed: PhotonFeature = {
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [77.7, 12.9] },
  properties: { osm_type: 'N', osm_id: 8, osm_key: 'place', osm_value: 'village', country: 'India', countrycode: 'IN' },
};

const sampleResponse: PhotonResponse = { type: 'FeatureCollection', features: [whitefield, busStop, unnamed] };

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

const samplePlace: Place = {
  id: 'N42',
  name: 'Whitefield',
  displayName: 'Whitefield, Bangalore East, Karnataka, India',
  placeType: 'suburb',
  locality: null,
  district: 'Bangalore East',
  city: null,
  state: 'Karnataka',
  country: 'India',
  countryCode: 'IN',
  latitude: 12.97,
  longitude: 77.75,
};

describe('toPlaces (Photon mapping)', () => {
  it('keeps only named localities and drops points of interest', () => {
    const places = toPlaces(sampleResponse);

    expect(places).toHaveLength(1);
    expect(places[0]).toMatchObject({
      id: 'N42',
      name: 'Whitefield',
      placeType: 'suburb',
      countryCode: 'IN',
      latitude: 12.97,
      longitude: 77.75,
    });
  });

  it('builds a display name from the most specific to the broadest area, without repeats', () => {
    const [place] = toPlaces(sampleResponse);
    expect(place?.displayName).toBe('Whitefield, Bangalore East, Karnataka, India');
  });
});

describe('PhotonProvider', () => {
  it('sends the India filter and locality tags, and sends the User-Agent header', async () => {
    const fetchImpl = vi.fn(async () => jsonResponse(sampleResponse));
    const provider = new PhotonProvider({
      baseUrl: 'https://photon.example',
      userAgent: 'PoolRide-test/1.0 (tests)',
      timeoutMs: 1000,
      fetchImpl,
    });

    await provider.search({ q: 'Whitefield', limit: 6, lat: 12.97, lon: 77.75 });

    const [url, init] = fetchImpl.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.pathname).toBe('/api');
    expect(url.searchParams.get('q')).toBe('Whitefield');
    expect(url.searchParams.get('countrycode')).toBe('IN');
    expect(url.searchParams.getAll('osm_tag')).toEqual([...LOCALITY_OSM_TAGS]);
    expect(url.searchParams.get('lat')).toBe('12.97');
    expect((init.headers as Record<string, string>)['User-Agent']).toBe('PoolRide-test/1.0 (tests)');
  });

  it('throws ServiceUnavailableError when the provider responds with an error', async () => {
    const provider = new PhotonProvider({
      baseUrl: 'https://photon.example',
      userAgent: 'PoolRide-test/1.0 (tests)',
      timeoutMs: 1000,
      fetchImpl: async () => new Response('down', { status: 500 }),
    });

    await expect(provider.search({ q: 'Whitefield', limit: 6 })).rejects.toBeInstanceOf(ServiceUnavailableError);
  });

  it('throws ServiceUnavailableError when the network request fails', async () => {
    const provider = new PhotonProvider({
      baseUrl: 'https://photon.example',
      userAgent: 'PoolRide-test/1.0 (tests)',
      timeoutMs: 1000,
      fetchImpl: async () => {
        throw new TypeError('fetch failed');
      },
    });

    await expect(provider.reverse({ lat: 12.97, lon: 77.75 })).rejects.toBeInstanceOf(ServiceUnavailableError);
  });
});

describe('TtlCache', () => {
  it('expires entries after the TTL', () => {
    let now = 1_000;
    const cache = new TtlCache<string>(500, 10, () => now);

    cache.set('a', 'value');
    expect(cache.get('a')).toBe('value');

    now = 1_500;
    expect(cache.get('a')).toBeUndefined();
  });

  it('evicts the oldest entry when full', () => {
    const cache = new TtlCache<number>(60_000, 2);

    cache.set('a', 1);
    cache.set('b', 2);
    cache.set('c', 3);

    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe(2);
    expect(cache.get('c')).toBe(3);
  });
});

describe('PlacesService', () => {
  it('serves repeated searches from the cache', async () => {
    const provider: PlacesProvider = {
      search: vi.fn(async () => [samplePlace]),
      reverse: vi.fn(async () => null),
    };
    const service = new PlacesService(provider, { cacheTtlSeconds: 60 });

    await service.search({ q: 'Whitefield', limit: 6 });
    const second = await service.search({ q: '  whitefield ', limit: 6 });

    expect(second).toEqual([samplePlace]);
    expect(provider.search).toHaveBeenCalledTimes(1);
  });

  it('throws NotFoundError when no locality is near the point', async () => {
    const provider: PlacesProvider = {
      search: vi.fn(async () => []),
      reverse: vi.fn(async () => null),
    };
    const service = new PlacesService(provider, { cacheTtlSeconds: 60 });

    await expect(service.reverse({ lat: 0, lon: 0 })).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('places routes', () => {
  let app: FastifyInstance;
  let provider: PlacesProvider;

  beforeEach(async () => {
    provider = {
      search: vi.fn(async () => [samplePlace]),
      reverse: vi.fn(async () => samplePlace),
    };
    // Low limit so the rate-limit test runs quickly
    app = await buildApp(loadEnv({ LOG_LEVEL: 'silent', PLACES_RATE_LIMIT_PER_MINUTE: '3' }), {
      placesProvider: provider,
    });
  });

  afterEach(async () => {
    await app.close();
  });

  it('GET /places/autocomplete returns results', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/places/autocomplete?q=Whitefield' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ results: [samplePlace] });
  });

  it('rejects a query shorter than two characters', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/places/autocomplete?q=a' });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('rejects lat without lon', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/places/autocomplete?q=Whitefield&lat=12.9' });

    expect(res.statusCode).toBe(400);
  });

  it('GET /places/reverse returns the nearest locality', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/places/reverse?lat=12.97&lon=77.75' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(samplePlace);
  });

  it('GET /places/reverse returns 404 when nothing is found', async () => {
    vi.mocked(provider.reverse).mockResolvedValueOnce(null);

    const res = await app.inject({ method: 'GET', url: '/api/v1/places/reverse?lat=0&lon=0' });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('returns 429 after the per-minute limit is reached', async () => {
    const url = '/api/v1/places/autocomplete?q=Whitefield';
    for (let i = 0; i < 3; i++) {
      const ok = await app.inject({ method: 'GET', url });
      expect(ok.statusCode).toBe(200);
    }

    const limited = await app.inject({ method: 'GET', url });

    expect(limited.statusCode).toBe(429);
    expect(limited.json()).toMatchObject({ error: { code: 'RATE_LIMITED' } });
  });
});
