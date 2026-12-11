import type { Coordinates, WeatherForecast, WeatherProvider } from "@/lib/weather/weatherProvider";

/** Coordinates are rounded to about 1 km so nearby lookups share one cached forecast. */
const COORDINATE_PRECISION = 2;

export interface WeatherCacheStore {
  get(key: string): WeatherForecast | undefined;
  set(key: string, value: WeatherForecast, ttlMs: number): void;
}

export interface MemoryWeatherCacheOptions {
  /** Upper bound on stored forecasts, so memory use cannot grow without limit. */
  maxEntries: number;
  now?: () => number;
}

interface CacheEntry {
  value: WeatherForecast;
  expiresAt: number;
}

/**
 * In-process cache. Each server instance keeps its own copy, so it reduces
 * repeat calls within one instance only. A shared store is needed for a
 * fleet-wide cache (see ADR-0010 in docs/decisions.md).
 */
export function createMemoryWeatherCache(options: MemoryWeatherCacheOptions): WeatherCacheStore {
  if (!Number.isInteger(options.maxEntries) || options.maxEntries < 1) {
    throw new RangeError("Cache size must be a positive integer.");
  }
  const now = options.now ?? Date.now;
  const entries = new Map<string, CacheEntry>();

  return {
    get(key) {
      const entry = entries.get(key);
      if (!entry) return undefined;
      if (entry.expiresAt <= now()) {
        entries.delete(key);
        return undefined;
      }
      return entry.value;
    },

    set(key, value, ttlMs) {
      entries.delete(key);
      if (entries.size >= options.maxEntries) {
        // Map keeps insertion order, so the first key is the oldest entry.
        const oldest = entries.keys().next().value;
        if (oldest !== undefined) entries.delete(oldest);
      }
      entries.set(key, { value, expiresAt: now() + ttlMs });
    },
  };
}

export interface CachedWeatherProviderOptions {
  provider: WeatherProvider;
  cache: WeatherCacheStore;
  ttlMs: number;
}

export function cacheKey(providerName: string, coordinates: Coordinates, days: number): string {
  return [
    providerName,
    coordinates.latitude.toFixed(COORDINATE_PRECISION),
    coordinates.longitude.toFixed(COORDINATE_PRECISION),
    days,
  ].join(":");
}

/** Serves repeat forecasts from the cache. Only successful forecasts are stored. */
export function createCachedWeatherProvider(options: CachedWeatherProviderOptions): WeatherProvider {
  const { provider, cache, ttlMs } = options;
  return {
    name: provider.name,
    async getForecast(coordinates, days) {
      const key = cacheKey(provider.name, coordinates, days);
      const cached = cache.get(key);
      if (cached) return cached;

      const forecast = await provider.getForecast(coordinates, days);
      cache.set(key, forecast, ttlMs);
      return forecast;
    },
  };
}
