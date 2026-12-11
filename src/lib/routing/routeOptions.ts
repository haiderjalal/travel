import type { RouteSummary } from "@/lib/routing/routingProvider";

export interface RouteOptions {
  shortest: RouteSummary;
  fastest: RouteSummary;
}

/**
 * Picks the shortest and fastest routes from a provider's list. Ties on the
 * main measure go to the other one, so the fastest route is never longer than
 * needed and the shortest is never slower than needed. Returns null for no routes.
 */
export function selectRouteOptions(routes: readonly RouteSummary[]): RouteOptions | null {
  const [first, ...rest] = routes;
  if (!first) return null;

  let shortest = first;
  let fastest = first;
  for (const route of rest) {
    if (
      route.distanceMeters < shortest.distanceMeters ||
      (route.distanceMeters === shortest.distanceMeters && route.durationSeconds < shortest.durationSeconds)
    ) {
      shortest = route;
    }
    if (
      route.durationSeconds < fastest.durationSeconds ||
      (route.durationSeconds === fastest.durationSeconds && route.distanceMeters < fastest.distanceMeters)
    ) {
      fastest = route;
    }
  }
  return { shortest, fastest };
}
