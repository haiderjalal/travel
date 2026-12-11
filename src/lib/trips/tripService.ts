import { z } from "zod";

import type { Trip } from "@/lib/trips/trip";
import type { TripExport } from "@/lib/trips/tripExport";
import type { TripRepository } from "@/lib/trips/tripRepository";
import { createTripSchema, updateTripSchema } from "@/lib/validations/trip";

/** Raised for input the schemas reject. Messages come from the schemas and are safe to show. */
export class TripValidationError extends Error {
  readonly issues: readonly { path: string; message: string }[];

  constructor(issues: readonly { path: string; message: string }[]) {
    super("Trip details are invalid.");
    this.name = "TripValidationError";
    this.issues = issues;
  }
}

const tripIdSchema = z.uuid();

function toValidationError(error: z.ZodError): TripValidationError {
  return new TripValidationError(
    error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
  );
}

export interface TripService {
  listTrips(): Promise<Trip[]>;
  getTrip(tripId: string): Promise<Trip | null>;
  createTrip(ownerId: string, input: unknown): Promise<Trip>;
  updateTrip(tripId: string, input: unknown): Promise<Trip | null>;
  deleteTrip(tripId: string): Promise<boolean>;
  exportTrips(): Promise<TripExport>;
}

/**
 * Trip business rules: validate input before any query, then delegate to the
 * repository. Authorization is enforced by the database, not here.
 */
export function createTripService(repository: TripRepository): TripService {
  return {
    listTrips: () => repository.listOwnTrips(),

    async getTrip(tripId) {
      return repository.getOwnTrip(tripIdOrThrow(tripId));
    },

    async createTrip(ownerId, input) {
      const parsedOwner = tripIdSchema.parse(ownerId);
      const parsed = createTripSchema.safeParse(input);
      if (!parsed.success) throw toValidationError(parsed.error);
      return repository.insertTrip(parsedOwner, parsed.data);
    },

    async updateTrip(tripId, input) {
      const parsedId = tripIdOrThrow(tripId);
      const parsed = updateTripSchema.safeParse(input);
      if (!parsed.success) throw toValidationError(parsed.error);
      return repository.updateOwnTrip(parsedId, parsed.data);
    },

    async deleteTrip(tripId) {
      return repository.softDeleteOwnTrip(tripIdOrThrow(tripId));
    },

    exportTrips: () => repository.exportOwnTrips(),
  };
}

function tripIdOrThrow(tripId: string): string {
  return tripIdSchema.parse(tripId);
}
