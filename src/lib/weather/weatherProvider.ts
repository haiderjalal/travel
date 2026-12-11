/** Geographic point in decimal degrees, validated before any provider call. */
export interface Coordinates {
  latitude: number;
  longitude: number;
}

/** One day of forecast. Values are advisory and may be stale (see CLAUDE.md). */
export interface WeatherDay {
  date: string;
  maxTempC: number;
  minTempC: number;
  precipitationProbabilityPercent: number | null;
  weatherCode: number;
}

export interface WeatherForecast {
  provider: string;
  attribution: string;
  days: WeatherDay[];
}

/** Adapters implement this so the rest of the app never depends on one vendor. */
export interface WeatherProvider {
  readonly name: string;
  getForecast(coordinates: Coordinates, days: number): Promise<WeatherForecast>;
}

/** Raised when a provider cannot return a usable forecast. The message is safe to show. */
export class WeatherUnavailableError extends Error {
  constructor() {
    super("Weather is unavailable right now. Please try again later.");
    this.name = "WeatherUnavailableError";
  }
}
