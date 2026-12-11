/** Geographic point in decimal degrees. */
export interface RoutePoint {
  latitude: number;
  longitude: number;
}

/** A road route. Durations are estimates and exclude live traffic (see T046). */
export interface RouteSummary {
  distanceMeters: number;
  durationSeconds: number;
  /** Line as [longitude, latitude] pairs, the order GeoJSON uses. */
  geometry: Array<[number, number]>;
}

export interface RoutingProvider {
  readonly name: string;
  /** Returns the service's routes, which may include alternatives, in its own order. */
  getRoutes(origin: RoutePoint, destination: RoutePoint): Promise<RouteSummary[]>;
}

/** Raised when a provider cannot return a usable route. The message is safe to show. */
export class RoutingUnavailableError extends Error {
  constructor() {
    super("Route information is unavailable right now. Please try again later.");
    this.name = "RoutingUnavailableError";
  }
}
