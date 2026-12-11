import { z } from "zod";

import { logger } from "@/lib/logging/logger";
import {
  WeatherUnavailableError,
  type Coordinates,
  type WeatherDay,
  type WeatherForecast,
  type WeatherProvider,
} from "@/lib/weather/weatherProvider";

const OPEN_METEO_FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const OPEN_METEO_ATTRIBUTION = "Weather data by Open-Meteo.com";
/** Open-Meteo forecasts up to 16 days; the cap keeps requests bounded. */
const MAX_FORECAST_DAYS = 16;
const MIN_FORECAST_DAYS = 1;
const REQUEST_TIMEOUT_MS = 5_000;

const coordinatesSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

const openMeteoResponseSchema = z.object({
  daily: z.object({
    time: z.array(z.iso.date()),
    temperature_2m_max: z.array(z.number()),
    temperature_2m_min: z.array(z.number()),
    precipitation_probability_max: z.array(z.number().nullable()),
    weather_code: z.array(z.number().int()),
  }),
}).refine(
  ({ daily }) =>
    [daily.temperature_2m_max, daily.temperature_2m_min, daily.precipitation_probability_max, daily.weather_code]
      .every((values) => values.length === daily.time.length),
  { message: "Daily arrays must have matching lengths." },
);

type OpenMeteoResponse = z.infer<typeof openMeteoResponseSchema>;

export interface OpenMeteoAdapterOptions {
  fetchImpl?: typeof fetch;
}

function toWeatherDays(response: OpenMeteoResponse): WeatherDay[] {
  const { daily } = response;
  return daily.time.map((date, index) => ({
    date,
    maxTempC: daily.temperature_2m_max[index] ?? 0,
    minTempC: daily.temperature_2m_min[index] ?? 0,
    precipitationProbabilityPercent: daily.precipitation_probability_max[index] ?? null,
    weatherCode: daily.weather_code[index] ?? 0,
  }));
}

/**
 * Open-Meteo adapter. Requests use a timeout, responses are validated before use,
 * and every failure becomes the same safe error so callers can show a degraded state.
 */
export function createOpenMeteoAdapter(options: OpenMeteoAdapterOptions = {}): WeatherProvider {
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    name: "open-meteo",

    async getForecast(coordinates: Coordinates, days: number): Promise<WeatherForecast> {
      const parsedCoordinates = coordinatesSchema.safeParse(coordinates);
      const parsedDays = z.number().int().min(MIN_FORECAST_DAYS).max(MAX_FORECAST_DAYS).safeParse(days);
      if (!parsedCoordinates.success || !parsedDays.success) {
        throw new WeatherUnavailableError();
      }

      const url = new URL(OPEN_METEO_FORECAST_URL);
      url.searchParams.set("latitude", String(parsedCoordinates.data.latitude));
      url.searchParams.set("longitude", String(parsedCoordinates.data.longitude));
      url.searchParams.set(
        "daily",
        "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code",
      );
      url.searchParams.set("forecast_days", String(parsedDays.data));
      url.searchParams.set("timezone", "auto");

      let body: unknown;
      try {
        const response = await fetchImpl(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
        if (!response.ok) {
          logger.warn("Weather provider returned an error", { provider: "open-meteo", status: response.status });
          throw new WeatherUnavailableError();
        }
        body = await response.json();
      } catch (error) {
        if (error instanceof WeatherUnavailableError) throw error;
        logger.error("Weather provider request failed", { provider: "open-meteo", reason: errorCode(error) });
        throw new WeatherUnavailableError();
      }

      const parsed = openMeteoResponseSchema.safeParse(body);
      if (!parsed.success) {
        logger.error("Weather provider response failed validation", { provider: "open-meteo" });
        throw new WeatherUnavailableError();
      }

      return { provider: "open-meteo", attribution: OPEN_METEO_ATTRIBUTION, days: toWeatherDays(parsed.data) };
    },
  };
}

function errorCode(error: unknown): string {
  return error instanceof Error ? error.name : "unknown";
}
