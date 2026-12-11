import { describe, expect, it } from "vitest";

import { createOpenMeteoAdapter } from "@/lib/weather/openMeteoAdapter";
import { WeatherUnavailableError } from "@/lib/weather/weatherProvider";

const HUNZA = { latitude: 36.32, longitude: 74.66 };

function validBody(): unknown {
  return {
    daily: {
      time: ["2026-06-01", "2026-06-02"],
      temperature_2m_max: [24.5, 22.1],
      temperature_2m_min: [11.0, 9.4],
      precipitation_probability_max: [10, null],
      weather_code: [1, 61],
    },
  };
}

function adapterReturning(body: unknown, init: { ok?: boolean; status?: number } = {}): {
  adapter: ReturnType<typeof createOpenMeteoAdapter>;
  requests: URL[];
} {
  const requests: URL[] = [];
  const fetchImpl = (async (input: URL | RequestInfo) => {
    requests.push(new URL(String(input)));
    return new Response(JSON.stringify(body), { status: init.status ?? 200 });
  }) as typeof fetch;
  return { adapter: createOpenMeteoAdapter({ fetchImpl }), requests };
}

describe("open-meteo adapter", () => {
  it("maps a valid response to forecast days with attribution", async () => {
    const { adapter } = adapterReturning(validBody());
    const forecast = await adapter.getForecast(HUNZA, 2);

    expect(forecast.provider).toBe("open-meteo");
    expect(forecast.attribution).toBe("Weather data by Open-Meteo.com");
    expect(forecast.days).toEqual([
      { date: "2026-06-01", maxTempC: 24.5, minTempC: 11, precipitationProbabilityPercent: 10, weatherCode: 1 },
      { date: "2026-06-02", maxTempC: 22.1, minTempC: 9.4, precipitationProbabilityPercent: null, weatherCode: 61 },
    ]);
  });

  it("sends the coordinates, day count and timezone it was given", async () => {
    const { adapter, requests } = adapterReturning(validBody());
    await adapter.getForecast(HUNZA, 7);

    const url = requests[0];
    expect(url?.origin + url?.pathname).toBe("https://api.open-meteo.com/v1/forecast");
    expect(url?.searchParams.get("latitude")).toBe("36.32");
    expect(url?.searchParams.get("longitude")).toBe("74.66");
    expect(url?.searchParams.get("forecast_days")).toBe("7");
    expect(url?.searchParams.get("timezone")).toBe("auto");
  });

  it("refuses coordinates outside the valid range without calling the provider", async () => {
    const { adapter, requests } = adapterReturning(validBody());
    await expect(adapter.getForecast({ latitude: 91, longitude: 0 }, 2)).rejects.toBeInstanceOf(
      WeatherUnavailableError,
    );
    expect(requests).toEqual([]);
  });

  it("refuses a day count above the provider's limit", async () => {
    const { adapter, requests } = adapterReturning(validBody());
    await expect(adapter.getForecast(HUNZA, 17)).rejects.toBeInstanceOf(WeatherUnavailableError);
    expect(requests).toEqual([]);
  });

  it("treats an error status as unavailable", async () => {
    const { adapter } = adapterReturning({ reason: "rate limited" }, { status: 429 });
    await expect(adapter.getForecast(HUNZA, 2)).rejects.toBeInstanceOf(WeatherUnavailableError);
  });

  it("rejects a response whose shape is wrong", async () => {
    const { adapter } = adapterReturning({ daily: { time: ["2026-06-01"] } });
    await expect(adapter.getForecast(HUNZA, 1)).rejects.toBeInstanceOf(WeatherUnavailableError);
  });

  it("rejects daily arrays of different lengths", async () => {
    const body = validBody() as { daily: { weather_code: number[] } };
    body.daily.weather_code = [1];
    const { adapter } = adapterReturning(body);
    await expect(adapter.getForecast(HUNZA, 2)).rejects.toBeInstanceOf(WeatherUnavailableError);
  });

  it("rejects a date that is not a calendar date", async () => {
    const body = validBody() as { daily: { time: string[] } };
    body.daily.time = ["2026-02-31", "2026-06-02"];
    const { adapter } = adapterReturning(body);
    await expect(adapter.getForecast(HUNZA, 2)).rejects.toBeInstanceOf(WeatherUnavailableError);
  });

  it("turns a network failure into the same safe error", async () => {
    const fetchImpl = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    const adapter = createOpenMeteoAdapter({ fetchImpl });
    await expect(adapter.getForecast(HUNZA, 2)).rejects.toBeInstanceOf(WeatherUnavailableError);
  });

  it("passes a timeout signal to the request", async () => {
    let signal: AbortSignal | undefined;
    const fetchImpl = (async (_input: URL | RequestInfo, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Response(JSON.stringify(validBody()));
    }) as typeof fetch;
    await createOpenMeteoAdapter({ fetchImpl }).getForecast(HUNZA, 2);
    expect(signal).toBeDefined();
    expect(signal?.aborted).toBe(false);
  });
});
