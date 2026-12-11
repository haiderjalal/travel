import { describe, expect, it } from "vitest";

import { createRateLimiter, type RateLimitStore } from "@/lib/rateLimit/rateLimiter";
import { createCachedWeatherProvider, createMemoryWeatherCache } from "@/lib/weather/weatherCache";
import { createRateLimitedWeatherProvider } from "@/lib/weather/rateLimitedWeatherProvider";
import { createOpenMeteoAdapter } from "@/lib/weather/openMeteoAdapter";
import { WeatherUnavailableError } from "@/lib/weather/weatherProvider";
import { createOsrmAdapter } from "@/lib/routing/osrmAdapter";
import { RoutingUnavailableError } from "@/lib/routing/routingProvider";
import { withDegradation } from "@/lib/degraded/degradedResult";

const HUNZA = { latitude: 36.32, longitude: 74.66 };
const LAHORE = { latitude: 31.52, longitude: 74.36 };
const ISLAMABAD = { latitude: 33.68, longitude: 73.04 };

function validWeatherBody(): unknown {
  return {
    daily: {
      time: ["2026-06-01"],
      temperature_2m_max: [20],
      temperature_2m_min: [10],
      precipitation_probability_max: [0],
      weather_code: [0],
    },
  };
}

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

/** Fetch stub that fails with a network error until `healthy` is set. */
function flakyFetch(state: { healthy: boolean }, body: unknown): typeof fetch {
  return (async () => {
    if (!state.healthy) throw new TypeError("fetch failed");
    return new Response(JSON.stringify(body));
  }) as typeof fetch;
}

describe("weather degraded mode", () => {
  it("shows the page as degraded when the provider is down, then recovers", async () => {
    const state = { healthy: false };
    const weather = createCachedWeatherProvider({
      provider: createRateLimitedWeatherProvider({
        provider: createOpenMeteoAdapter({ fetchImpl: flakyFetch(state, validWeatherBody()) }),
        limiter: createRateLimiter({ store: memoryLimitStore(), limit: 100, windowMs: 60_000 }),
      }),
      cache: createMemoryWeatherCache({ maxEntries: 10 }),
      ttlMs: 60_000,
    });
    const isOutage = (error: unknown): boolean => error instanceof WeatherUnavailableError;

    const down = await withDegradation(() => weather.getForecast(HUNZA, 1), isOutage);
    expect(down).toEqual({ status: "degraded", reason: "unavailable" });

    state.healthy = true;
    const up = await withDegradation(() => weather.getForecast(HUNZA, 1), isOutage);
    expect(up.status).toBe("available");
  });

  it("serves a cached forecast while the provider is down", async () => {
    const state = { healthy: true };
    const weather = createCachedWeatherProvider({
      provider: createOpenMeteoAdapter({ fetchImpl: flakyFetch(state, validWeatherBody()) }),
      cache: createMemoryWeatherCache({ maxEntries: 10 }),
      ttlMs: 60_000,
    });
    await weather.getForecast(HUNZA, 1);

    state.healthy = false;
    const again = await withDegradation(
      () => weather.getForecast(HUNZA, 1),
      (error) => error instanceof WeatherUnavailableError,
    );
    expect(again.status).toBe("available");
  });

  it("reports a rate-limited weather call as degraded rather than as an error", async () => {
    const state = { healthy: true };
    const weather = createRateLimitedWeatherProvider({
      provider: createOpenMeteoAdapter({ fetchImpl: flakyFetch(state, validWeatherBody()) }),
      limiter: createRateLimiter({ store: memoryLimitStore(), limit: 1, windowMs: 60_000 }),
    });
    await weather.getForecast(HUNZA, 1);
    const blocked = await withDegradation(
      () => weather.getForecast(HUNZA, 1),
      (error) => error instanceof WeatherUnavailableError,
    );
    expect(blocked).toEqual({ status: "degraded", reason: "unavailable" });
  });
});

describe("routing degraded mode", () => {
  it("shows routing as degraded when the service returns an error", async () => {
    const fetchImpl = (async () => new Response("{}", { status: 503 })) as typeof fetch;
    const routing = createOsrmAdapter({ baseUrl: "https://router.example.test", fetchImpl });
    const result = await withDegradation(
      () => routing.getRoutes(LAHORE, ISLAMABAD),
      (error) => error instanceof RoutingUnavailableError,
    );
    expect(result).toEqual({ status: "degraded", reason: "unavailable" });
  });

  it("does not hide an unexpected bug as a degraded state", async () => {
    await expect(
      withDegradation(
        async () => {
          throw new Error("unexpected");
        },
        (error) => error instanceof RoutingUnavailableError,
      ),
    ).rejects.toThrow("unexpected");
  });
});
