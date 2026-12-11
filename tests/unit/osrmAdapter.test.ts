import { describe, expect, it } from "vitest";

import { createOsrmAdapter } from "@/lib/routing/osrmAdapter";
import { RoutingUnavailableError } from "@/lib/routing/routingProvider";

const BASE = "https://router.example.test";
const LAHORE = { latitude: 31.5204, longitude: 74.3587 };
const ISLAMABAD = { latitude: 33.6844, longitude: 73.0479 };

function okBody(): unknown {
  return {
    code: "Ok",
    routes: [
      {
        distance: 375_000,
        duration: 19_800,
        geometry: {
          type: "LineString",
          coordinates: [
            [74.3587, 31.5204],
            [73.0479, 33.6844],
          ],
        },
      },
    ],
  };
}

function adapterReturning(body: unknown, init: { status?: number } = {}): {
  adapter: ReturnType<typeof createOsrmAdapter>;
  requests: URL[];
} {
  const requests: URL[] = [];
  const fetchImpl = (async (input: URL | RequestInfo) => {
    requests.push(new URL(String(input)));
    return new Response(JSON.stringify(body), { status: init.status ?? 200 });
  }) as typeof fetch;
  return { adapter: createOsrmAdapter({ baseUrl: BASE, fetchImpl }), requests };
}

describe("osrm adapter", () => {
  it("maps a valid route to distance, duration and geometry", async () => {
    const { adapter } = adapterReturning(okBody());
    const route = await adapter.getRoute(LAHORE, ISLAMABAD);

    expect(route).toEqual({
      distanceMeters: 375_000,
      durationSeconds: 19_800,
      geometry: [
        [74.3587, 31.5204],
        [73.0479, 33.6844],
      ],
    });
  });

  it("sends origin then destination as longitude,latitude on the driving profile", async () => {
    const { adapter, requests } = adapterReturning(okBody());
    await adapter.getRoute(LAHORE, ISLAMABAD);

    const url = requests[0];
    expect(url?.origin).toBe(BASE);
    expect(url?.pathname).toBe("/route/v1/driving/74.3587,31.5204;73.0479,33.6844");
    expect(url?.searchParams.get("geometries")).toBe("geojson");
    expect(url?.searchParams.get("alternatives")).toBe("false");
  });

  it("refuses a base URL that is not https", () => {
    expect(() => createOsrmAdapter({ baseUrl: "http://router.example.test" })).toThrow(RangeError);
    expect(() => createOsrmAdapter({ baseUrl: "not a url" })).toThrow(RangeError);
  });

  it("refuses coordinates out of range without calling the provider", async () => {
    const { adapter, requests } = adapterReturning(okBody());
    await expect(adapter.getRoute({ latitude: 95, longitude: 0 }, ISLAMABAD)).rejects.toBeInstanceOf(
      RoutingUnavailableError,
    );
    expect(requests).toEqual([]);
  });

  it("treats a provider error status as unavailable", async () => {
    const { adapter } = adapterReturning({ code: "TooBig" }, { status: 400 });
    await expect(adapter.getRoute(LAHORE, ISLAMABAD)).rejects.toBeInstanceOf(RoutingUnavailableError);
  });

  it("rejects an OSRM response whose code is not Ok", async () => {
    const { adapter } = adapterReturning({ code: "NoRoute", routes: [] });
    await expect(adapter.getRoute(LAHORE, ISLAMABAD)).rejects.toBeInstanceOf(RoutingUnavailableError);
  });

  it("rejects a route whose geometry is not a valid line", async () => {
    const body = okBody() as { routes: Array<{ geometry: { coordinates: unknown } }> };
    const [route] = body.routes;
    if (route) route.geometry.coordinates = [[74.3587, 31.5204]];
    const { adapter } = adapterReturning(body);
    await expect(adapter.getRoute(LAHORE, ISLAMABAD)).rejects.toBeInstanceOf(RoutingUnavailableError);
  });

  it("turns a network failure into the same safe error", async () => {
    const fetchImpl = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    const adapter = createOsrmAdapter({ baseUrl: BASE, fetchImpl });
    await expect(adapter.getRoute(LAHORE, ISLAMABAD)).rejects.toBeInstanceOf(RoutingUnavailableError);
  });
});
