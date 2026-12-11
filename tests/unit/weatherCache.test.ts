import { describe, expect, it } from "vitest";

import { createMemoryWeatherCache, createCachedWeatherProvider, cacheKey } from "@/lib/weather/weatherCache";
import { createRateLimiter, type RateLimitStore } from "@/lib/rateLimit/rateLimiter";
import { createRateLimitedWeatherProvider } from "@/lib/weather/rateLimitedWeatherProvider";
import {
  WeatherUnavailableError,
  type Coordinates,
  type WeatherForecast,
  type WeatherProvider,
} from "@/lib/weather/weatherProvider";

const HUNZA: Coordinates = { latitude: 36.3213, longitude: 74.6542 };
const FORECAST: WeatherForecast = {
  provider: "fake",
  attribution: "test",
  days: [{ date: "2026-06-01", maxTempC: 20, minTempC: 10, precipitationProbabilityPercent: null, weatherCode: 0 }],
};

function countingProvider(): WeatherProvider & { calls: number } {
  const provider = {
    name: "fake",
    calls: 0,
    async getForecast(): Promise<WeatherForecast> {
      provider.calls += 1;
      return FORECAST;
    },
  };
  return provider;
}

function clock(start: number): { now: () => number; advance: (ms: number) => void } {
  let current = start;
  return { now: () => current, advance: (ms) => (current += ms) };
}

describe("memory weather cache", () => {
  it("returns a stored value until its time-to-live ends", () => {
    const time = clock(0);
    const cache = createMemoryWeatherCache({ maxEntries: 10, now: time.now });
    cache.set("k", FORECAST, 1000);
    expect(cache.get("k")).toEqual(FORECAST);
    time.advance(1000);
    expect(cache.get("k")).toBeUndefined();
  });

  it("evicts the oldest entry once the size bound is reached", () => {
    const cache = createMemoryWeatherCache({ maxEntries: 2 });
    cache.set("a", FORECAST, 60_000);
    cache.set("b", FORECAST, 60_000);
    cache.set("c", FORECAST, 60_000);
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("b")).toEqual(FORECAST);
    expect(cache.get("c")).toEqual(FORECAST);
  });

  it("refuses a size bound that is not a positive integer", () => {
    expect(() => createMemoryWeatherCache({ maxEntries: 0 })).toThrow(RangeError);
  });
});

describe("cached weather provider", () => {
  it("calls the provider once for repeat requests within the time-to-live", async () => {
    const provider = countingProvider();
    const cached = createCachedWeatherProvider({
      provider,
      cache: createMemoryWeatherCache({ maxEntries: 10 }),
      ttlMs: 60_000,
    });
    await cached.getForecast(HUNZA, 3);
    await cached.getForecast(HUNZA, 3);
    expect(provider.calls).toBe(1);
  });

  it("treats nearby coordinates as the same cached area", async () => {
    const provider = countingProvider();
    const cached = createCachedWeatherProvider({
      provider,
      cache: createMemoryWeatherCache({ maxEntries: 10 }),
      ttlMs: 60_000,
    });
    await cached.getForecast(HUNZA, 3);
    await cached.getForecast({ latitude: 36.3209, longitude: 74.6538 }, 3);
    expect(provider.calls).toBe(1);
  });

  it("keeps different day counts apart", async () => {
    const provider = countingProvider();
    const cached = createCachedWeatherProvider({
      provider,
      cache: createMemoryWeatherCache({ maxEntries: 10 }),
      ttlMs: 60_000,
    });
    await cached.getForecast(HUNZA, 3);
    await cached.getForecast(HUNZA, 7);
    expect(provider.calls).toBe(2);
  });

  it("does not cache a failed request", async () => {
    let attempts = 0;
    const failing: WeatherProvider = {
      name: "fake",
      async getForecast() {
        attempts += 1;
        if (attempts === 1) throw new WeatherUnavailableError();
        return FORECAST;
      },
    };
    const cached = createCachedWeatherProvider({
      provider: failing,
      cache: createMemoryWeatherCache({ maxEntries: 10 }),
      ttlMs: 60_000,
    });
    await expect(cached.getForecast(HUNZA, 3)).rejects.toBeInstanceOf(WeatherUnavailableError);
    await expect(cached.getForecast(HUNZA, 3)).resolves.toEqual(FORECAST);
    expect(attempts).toBe(2);
  });

  it("builds keys from rounded coordinates, the provider name and days", () => {
    expect(cacheKey("open-meteo", HUNZA, 3)).toBe("open-meteo:36.32:74.65:3");
  });
});

function memoryLimitStore(): RateLimitStore {
  const counts = new Map<string, number>();
  return {
    async incrementWindow(key) {
      const next = (counts.get(key) ?? 0) + 1;
      counts.set(key, next);
      return next;
    },
  };
}

describe("rate-limited weather provider", () => {
  it("passes calls through while under the limit", async () => {
    const provider = countingProvider();
    const limited = createRateLimitedWeatherProvider({
      provider,
      limiter: createRateLimiter({ store: memoryLimitStore(), limit: 2, windowMs: 60_000 }),
    });
    await expect(limited.getForecast(HUNZA, 3)).resolves.toEqual(FORECAST);
    await expect(limited.getForecast(HUNZA, 3)).resolves.toEqual(FORECAST);
    expect(provider.calls).toBe(2);
  });

  it("refuses calls over the limit without reaching the provider", async () => {
    const provider = countingProvider();
    const limited = createRateLimitedWeatherProvider({
      provider,
      limiter: createRateLimiter({ store: memoryLimitStore(), limit: 1, windowMs: 60_000 }),
    });
    await limited.getForecast(HUNZA, 3);
    await expect(limited.getForecast(HUNZA, 3)).rejects.toBeInstanceOf(WeatherUnavailableError);
    expect(provider.calls).toBe(1);
  });
});
