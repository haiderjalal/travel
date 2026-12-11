import { describe, expect, it } from "vitest";

import { describeRoute, ROUTE_LIMITATIONS } from "@/lib/routing/routeDisplay";

const GEOMETRY: Array<[number, number]> = [[74.3587, 31.5204], [73.0479, 33.6844]];
const COMPUTED_AT = new Date("2026-06-01T06:00:00.000Z");

describe("describeRoute", () => {
  it("rounds distance to 0.1 km", () => {
    const display = describeRoute({ distanceMeters: 375_449, durationSeconds: 60, geometry: GEOMETRY }, COMPUTED_AT);
    expect(display.distanceKm).toBe(375.4);
  });

  it("splits duration into whole hours and minutes", () => {
    const display = describeRoute({ distanceMeters: 1, durationSeconds: 19_800, geometry: GEOMETRY }, COMPUTED_AT);
    expect(display.duration).toEqual({ hours: 5, minutes: 30 });
  });

  it("rounds duration to the nearest minute, carrying into the hour", () => {
    const display = describeRoute({ distanceMeters: 1, durationSeconds: 3_570, geometry: GEOMETRY }, COMPUTED_AT);
    expect(display.duration).toEqual({ hours: 1, minutes: 0 });
  });

  it("reports the time the estimate was computed, in ISO format", () => {
    const display = describeRoute({ distanceMeters: 1, durationSeconds: 60, geometry: GEOMETRY }, COMPUTED_AT);
    expect(display.computedAt).toBe("2026-06-01T06:00:00.000Z");
  });

  it("always carries every limitation", () => {
    const display = describeRoute({ distanceMeters: 1, durationSeconds: 60, geometry: GEOMETRY }, COMPUTED_AT);
    expect(display.limitations).toEqual(ROUTE_LIMITATIONS);
    expect(display.limitations).toContain("no-live-traffic");
  });
});
