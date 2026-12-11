import { z } from "zod";

import { logger } from "@/lib/logging/logger";
import {
  RoutingUnavailableError,
  type RouteSummary,
  type RoutePoint,
  type RoutingProvider,
} from "@/lib/routing/routingProvider";

const REQUEST_TIMEOUT_MS = 5_000;

const pointSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

const osrmResponseSchema = z.object({
  code: z.string(),
  routes: z
    .array(
      z.object({
        distance: z.number().nonnegative(),
        duration: z.number().nonnegative(),
        geometry: z.object({
          type: z.literal("LineString"),
          coordinates: z.array(z.tuple([z.number(), z.number()])).min(2),
        }),
      }),
    )
    .min(1),
});

export interface OsrmAdapterOptions {
  /**
   * Base URL of the OSRM or self-hosted server, for example
   * "https://router.example.com". Required: the public demo server is not for production.
   */
  baseUrl: string;
  fetchImpl?: typeof fetch;
}

/**
 * OSRM adapter. Coordinates are validated before the call, requests time out
 * after 5 s, and the response must be an "Ok" code with a valid line. Every
 * failure becomes the same safe error.
 */
export function createOsrmAdapter(options: OsrmAdapterOptions): RoutingProvider {
  const baseUrl = parseBaseUrl(options.baseUrl);
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    name: "osrm",

    async getRoute(origin: RoutePoint, destination: RoutePoint): Promise<RouteSummary> {
      const parsedOrigin = pointSchema.safeParse(origin);
      const parsedDestination = pointSchema.safeParse(destination);
      if (!parsedOrigin.success || !parsedDestination.success) {
        throw new RoutingUnavailableError();
      }

      const path = [parsedOrigin.data, parsedDestination.data]
        .map((point) => `${point.longitude},${point.latitude}`)
        .join(";");
      const url = new URL(`/route/v1/driving/${path}`, baseUrl);
      url.searchParams.set("overview", "full");
      url.searchParams.set("geometries", "geojson");
      url.searchParams.set("alternatives", "false");

      let body: unknown;
      try {
        const response = await fetchImpl(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
        if (!response.ok) {
          logger.warn("Routing provider returned an error", { provider: "osrm", status: response.status });
          throw new RoutingUnavailableError();
        }
        body = await response.json();
      } catch (error) {
        if (error instanceof RoutingUnavailableError) throw error;
        logger.error("Routing provider request failed", { provider: "osrm", reason: errorName(error) });
        throw new RoutingUnavailableError();
      }

      const parsed = osrmResponseSchema.safeParse(body);
      if (!parsed.success || parsed.data.code !== "Ok") {
        logger.error("Routing provider response failed validation", { provider: "osrm" });
        throw new RoutingUnavailableError();
      }

      const [route] = parsed.data.routes;
      if (!route) throw new RoutingUnavailableError();
      return {
        distanceMeters: route.distance,
        durationSeconds: route.duration,
        geometry: route.geometry.coordinates,
      };
    },
  };
}

function parseBaseUrl(raw: string): URL {
  const parsed = z.url({ protocol: /^https$/ }).safeParse(raw);
  if (!parsed.success) {
    throw new RangeError("Routing base URL must be an https URL.");
  }
  return new URL(parsed.data);
}

function errorName(error: unknown): string {
  return error instanceof Error ? error.name : "unknown";
}
