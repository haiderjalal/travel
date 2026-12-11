import type { RateLimiter } from "@/lib/rateLimit/rateLimiter";
import {
  WeatherUnavailableError,
  type Coordinates,
  type WeatherForecast,
  type WeatherProvider,
} from "@/lib/weather/weatherProvider";

export interface RateLimitedWeatherProviderOptions {
  provider: WeatherProvider;
  limiter: RateLimiter;
}

/**
 * Protects the provider's quota with one shared limit for all weather calls. Once
 * the limit is reached, callers get the same safe error as any other outage, so
 * the UI can show a degraded state.
 */
export function createRateLimitedWeatherProvider(options: RateLimitedWeatherProviderOptions): WeatherProvider {
  const { provider, limiter } = options;
  const limitKey = `weather:${provider.name}`;

  return {
    name: provider.name,
    async getForecast(coordinates: Coordinates, days: number): Promise<WeatherForecast> {
      const decision = await limiter.consume(limitKey);
      if (!decision.allowed) throw new WeatherUnavailableError();
      return provider.getForecast(coordinates, days);
    },
  };
}
