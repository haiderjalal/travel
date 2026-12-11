import type { RouteSummary } from "@/lib/routing/routingProvider";

/**
 * Limitations that must be shown with every route. Keys, not copy, so the UI
 * can translate them (English and Urdu) without this layer knowing the wording.
 */
export const ROUTE_LIMITATIONS = ["no-live-traffic", "estimate-only", "road-conditions-not-checked"] as const;
export type RouteLimitation = (typeof ROUTE_LIMITATIONS)[number];

const METERS_PER_KILOMETER = 1000;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;

export interface RouteDisplay {
  distanceKm: number;
  duration: { hours: number; minutes: number };
  /** ISO time the estimate was produced, so the UI can show how old it is. */
  computedAt: string;
  limitations: readonly RouteLimitation[];
}

/**
 * Turns a route into the values the preview shows. Distance is rounded to 0.1 km
 * and duration to whole minutes, which is as precise as a road estimate is.
 * Every result carries the limitations, so none can be shown without them.
 */
export function describeRoute(route: RouteSummary, computedAt: Date): RouteDisplay {
  const totalMinutes = Math.round(route.durationSeconds / SECONDS_PER_MINUTE);
  return {
    distanceKm: Math.round(route.distanceMeters / METERS_PER_KILOMETER * 10) / 10,
    duration: {
      hours: Math.floor(totalMinutes / MINUTES_PER_HOUR),
      minutes: totalMinutes % MINUTES_PER_HOUR,
    },
    computedAt: computedAt.toISOString(),
    limitations: ROUTE_LIMITATIONS,
  };
}
