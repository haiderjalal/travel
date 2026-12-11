import { describe, expect, it } from "vitest";

import { mapTripRow, tripRowSchema, type Trip } from "@/lib/trips/trip";
import { createTripService, TripValidationError } from "@/lib/trips/tripService";
import type { TripRepository } from "@/lib/trips/tripRepository";

const OWNER = "00000000-0000-4000-8000-00000000000a";
const TRIP_ID = "00000000-0000-4000-8000-0000000000a1";

const STORED: Trip = {
  id: TRIP_ID,
  title: "Hunza",
  description: null,
  startDate: null,
  endDate: null,
  visibility: "private",
  shareToken: "a".repeat(32),
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function fakeRepository(): TripRepository & { calls: string[]; lastInsert?: unknown; lastUpdate?: unknown } {
  const repo: TripRepository & { calls: string[]; lastInsert?: unknown; lastUpdate?: unknown } = {
    calls: [],
    async listOwnTrips() {
      repo.calls.push("list");
      return [STORED];
    },
    async getOwnTrip(id) {
      repo.calls.push(`get:${id}`);
      return id === TRIP_ID ? STORED : null;
    },
    async insertTrip(ownerId, input) {
      repo.calls.push("insert");
      repo.lastInsert = { ownerId, input };
      return STORED;
    },
    async exportOwnTrips() {
      repo.calls.push("export");
      return [];
    },
    async softDeleteOwnTrip(id) {
      repo.calls.push(`delete:${id}`);
      return id === TRIP_ID;
    },
    async updateOwnTrip(id, input) {
      repo.calls.push(`update:${id}`);
      repo.lastUpdate = input;
      return id === TRIP_ID ? STORED : null;
    },
  };
  return repo;
}

describe("row mapping", () => {
  it("maps a database row to a trip", () => {
    const row = tripRowSchema.parse({
      id: TRIP_ID,
      title: "Hunza",
      description: null,
      start_date: null,
      end_date: null,
      visibility: "private",
      share_token: "a".repeat(32),
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    });
    expect(mapTripRow(row)).toEqual(STORED);
  });

  it("rejects a row with an unknown visibility value", () => {
    expect(tripRowSchema.safeParse({ ...rawRow(), visibility: "friends" }).success).toBe(false);
  });
});

describe("trip service", () => {
  it("validates input before it reaches the repository", async () => {
    const repo = fakeRepository();
    const service = createTripService(repo);

    await expect(service.createTrip(OWNER, { title: "  " })).rejects.toBeInstanceOf(TripValidationError);
    expect(repo.calls).toEqual([]);
  });

  it("returns field paths and messages for invalid input", async () => {
    const service = createTripService(fakeRepository());
    try {
      await service.createTrip(OWNER, { title: "Swat", startDate: "2026-05-10", endDate: "2026-05-01" });
      expect.fail("expected a validation error");
    } catch (error) {
      expect(error).toBeInstanceOf(TripValidationError);
      expect((error as TripValidationError).issues).toEqual([
        { path: "endDate", message: expect.stringContaining("End date") },
      ]);
    }
  });

  it("passes the owner and the normalised input to the repository on create", async () => {
    const repo = fakeRepository();
    await createTripService(repo).createTrip(OWNER, { title: "  Swat  " });
    expect(repo.lastInsert).toEqual({
      ownerId: OWNER,
      input: {
        title: "Swat",
        description: null,
        startDate: null,
        endDate: null,
        visibility: "private",
      },
    });
  });

  it("rejects a malformed owner id before any write", async () => {
    const repo = fakeRepository();
    await expect(createTripService(repo).createTrip("not-a-uuid", { title: "Swat" })).rejects.toThrow();
    expect(repo.calls).toEqual([]);
  });

  it("applies only the fields the update sends", async () => {
    const repo = fakeRepository();
    await createTripService(repo).updateTrip(TRIP_ID, { visibility: "unlisted" });
    expect(repo.lastUpdate).toEqual({ visibility: "unlisted" });
  });

  it("returns null when the trip is not visible to the session", async () => {
    const service = createTripService(fakeRepository());
    await expect(service.getTrip("00000000-0000-4000-8000-0000000000ff")).resolves.toBeNull();
  });

  it("deletes only through the repository, after validating the id", async () => {
    const repo = fakeRepository();
    const service = createTripService(repo);
    await expect(service.deleteTrip("not-a-uuid")).rejects.toThrow();
    expect(repo.calls).toEqual([]);
    await expect(service.deleteTrip(TRIP_ID)).resolves.toBe(true);
    expect(repo.calls).toEqual([`delete:${TRIP_ID}`]);
  });

  it("exports through the repository without extra validation of its own", async () => {
    const repo = fakeRepository();
    await expect(createTripService(repo).exportTrips()).resolves.toEqual([]);
    expect(repo.calls).toEqual(["export"]);
  });

  it("lists the trips the repository returns", async () => {
    await expect(createTripService(fakeRepository()).listTrips()).resolves.toEqual([STORED]);
  });
});

function rawRow(): Record<string, unknown> {
  return {
    id: TRIP_ID,
    title: "Hunza",
    description: null,
    start_date: null,
    end_date: null,
    visibility: "private",
    share_token: "a".repeat(32),
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
}
