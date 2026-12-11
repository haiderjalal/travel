import { z } from "zod";

/** Visibility values. Keep in step with the CHECK constraint in migration 0013. */
export const TRIP_VISIBILITIES = ["private", "unlisted", "public"] as const;
export type TripVisibility = (typeof TRIP_VISIBILITIES)[number];

const tripFieldsSchema = z.object({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(5000).nullable(),
  startDate: z.iso.date().nullable(),
  endDate: z.iso.date().nullable(),
  visibility: z.enum(TRIP_VISIBILITIES),
});

/** ISO dates compare correctly as strings, so no date parsing is needed. */
function hasValidDateOrder(startDate: string | null | undefined, endDate: string | null | undefined): boolean {
  if (!startDate || !endDate) {
    return true;
  }
  return endDate >= startDate;
}

const DATE_ORDER_MESSAGE = "End date must be on or after the start date.";

/**
 * Input for creating a trip. Strict, so ownership, share tokens and any other
 * server-controlled field cannot be set by the client.
 */
export const createTripSchema = tripFieldsSchema
  .partial({ description: true, startDate: true, endDate: true, visibility: true })
  .extend({
    description: z.string().trim().max(5000).nullable().default(null),
    startDate: z.iso.date().nullable().default(null),
    endDate: z.iso.date().nullable().default(null),
    visibility: z.enum(TRIP_VISIBILITIES).default("private"),
  })
  .strict()
  .refine((trip) => hasValidDateOrder(trip.startDate, trip.endDate), {
    message: DATE_ORDER_MESSAGE,
    path: ["endDate"],
  });

/**
 * Partial update. Only the fields sent are changed. The date order is checked
 * only when both dates are in the same update; the database checks it otherwise.
 */
export const updateTripSchema = tripFieldsSchema
  .partial()
  .strict()
  .refine((trip) => hasValidDateOrder(trip.startDate, trip.endDate), {
    message: DATE_ORDER_MESSAGE,
    path: ["endDate"],
  });

export type CreateTripInput = z.infer<typeof createTripSchema>;
export type UpdateTripInput = z.infer<typeof updateTripSchema>;
