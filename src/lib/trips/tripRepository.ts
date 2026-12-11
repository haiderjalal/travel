import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { logger } from "@/lib/logging/logger";
import { mapTripRow, tripRowSchema, type Trip } from "@/lib/trips/trip";
import { tripExportSchema, type TripExport } from "@/lib/trips/tripExport";
import type { CreateTripInput, UpdateTripInput } from "@/lib/validations/trip";

const TRIP_COLUMNS =
  "id, title, description, start_date, end_date, visibility, share_token, created_at, updated_at";

export interface TripRepository {
  listOwnTrips(): Promise<Trip[]>;
  getOwnTrip(tripId: string): Promise<Trip | null>;
  insertTrip(ownerId: string, input: CreateTripInput): Promise<Trip>;
  updateOwnTrip(tripId: string, input: UpdateTripInput): Promise<Trip | null>;
  softDeleteOwnTrip(tripId: string): Promise<boolean>;
  exportOwnTrips(): Promise<TripExport>;
}

interface QueryError {
  code?: string;
  message: string;
}

/**
 * Logs the operation and error code only, never the message or the data, then
 * throws a generic error. Row Level Security decides what the session may see.
 */
function failQuery(operation: string, error: QueryError): never {
  logger.error("Trip query failed", { operation, code: error.code ?? "unknown" });
  throw new Error("Unable to process your trip right now.");
}

function parseRow(row: unknown): Trip {
  const parsed = tripRowSchema.safeParse(row);
  if (!parsed.success) {
    logger.error("Trip row failed validation", { issueCount: parsed.error.issues.length });
    throw new Error("Unable to process your trip right now.");
  }
  return mapTripRow(parsed.data);
}

function toColumns(input: UpdateTripInput): Record<string, unknown> {
  const columns: Record<string, unknown> = {};
  if (input.title !== undefined) columns.title = input.title;
  if (input.description !== undefined) columns.description = input.description;
  if (input.startDate !== undefined) columns.start_date = input.startDate;
  if (input.endDate !== undefined) columns.end_date = input.endDate;
  if (input.visibility !== undefined) columns.visibility = input.visibility;
  return columns;
}

/**
 * Trip queries through the signed-in user's session. The database's row-level
 * policies limit every query to the user's own trips, so no ownership filter is
 * needed here beyond the one that sets the owner on insert.
 */
export function createTripRepository(client: SupabaseClient): TripRepository {
  return {
    async listOwnTrips() {
      const { data, error } = await client
        .from("trips")
        .select(TRIP_COLUMNS)
        .order("created_at", { ascending: false });
      if (error) failQuery("listOwnTrips", error);
      return (data ?? []).map(parseRow);
    },

    async getOwnTrip(tripId) {
      const { data, error } = await client.from("trips").select(TRIP_COLUMNS).eq("id", tripId).maybeSingle();
      if (error) failQuery("getOwnTrip", error);
      return data === null ? null : parseRow(data);
    },

    async insertTrip(ownerId, input) {
      const { data, error } = await client
        .from("trips")
        .insert({
          owner_id: ownerId,
          title: input.title,
          description: input.description,
          start_date: input.startDate,
          end_date: input.endDate,
          visibility: input.visibility,
        })
        .select(TRIP_COLUMNS)
        .single();
      if (error) failQuery("insertTrip", error);
      return parseRow(data);
    },

    async updateOwnTrip(tripId, input) {
      const { data, error } = await client
        .from("trips")
        .update(toColumns(input))
        .eq("id", tripId)
        .select(TRIP_COLUMNS)
        .maybeSingle();
      if (error) failQuery("updateOwnTrip", error);
      return data === null ? null : parseRow(data);
    },

    async softDeleteOwnTrip(tripId) {
      const { data, error } = await client.rpc("soft_delete_trip", { p_trip_id: tripId });
      if (error) failQuery("softDeleteOwnTrip", error);
      return data === true;
    },

    async exportOwnTrips() {
      const { data, error } = await client.rpc("export_own_trips");
      if (error) failQuery("exportOwnTrips", error);
      const parsed = tripExportSchema.safeParse(data);
      if (!parsed.success) {
        logger.error("Trip export failed validation", { issueCount: parsed.error.issues.length });
        throw new Error("Unable to export your trips right now.");
      }
      return parsed.data;
    },
  };
}
