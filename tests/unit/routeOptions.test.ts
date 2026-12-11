import { describe, expect, it } from "vitest";

import { selectRouteOptions } from "@/lib/routing/routeOptions";
import type { RouteSummary } from "@/lib/routing/routingProvider";

const GEOMETRY: Array<[number, number]> = [
  [74.3587, 31.5204],
  [73.0479, 33.6844],
];

function route(distanceMeters: number, durationSeconds: number): RouteSummary {
  return { distanceMeters, durationSeconds, geometry: GEOMETRY };
}

describe("selectRouteOptions", () => {
  it("returns null when there are no routes", () => {
    expect(selectRouteOptions([])).toBeNull();
  });

  it("returns the one route as both shortest and fastest when only one exists", () => {
    const only = route(100_000, 3_600);
    expect(selectRouteOptions([only])).toEqual({ shortest: only, fastest: only });
  });

  it("picks the shortest and the fastest from different routes", () => {
    const shortButSlow = route(370_000, 22_000);
    const longButQuick = route(395_000, 18_000);
    expect(selectRouteOptions([shortButSlow, longButQuick])).toEqual({
      shortest: shortButSlow,
      fastest: longButQuick,
    });
  });

  it("breaks a distance tie for shortest by the shorter duration", () => {
    const slower = route(370_000, 22_000);
    const quicker = route(370_000, 20_000);
    expect(selectRouteOptions([slower, quicker])?.shortest).toBe(quicker);
  });

  it("breaks a duration tie for fastest by the shorter distance", () => {
    const longer = route(390_000, 18_000);
    const shorter = route(380_000, 18_000);
    expect(selectRouteOptions([longer, shorter])?.fastest).toBe(shorter);
  });

  it("does not change the order of the input", () => {
    const routes = [route(380_000, 19_000), route(370_000, 22_000)];
    const snapshot = [...routes];
    selectRouteOptions(routes);
    expect(routes).toEqual(snapshot);
  });
});
