import { z } from "zod";

import { TRIP_VISIBILITIES, type TripVisibility } from "@/lib/validations/trip";

/** A trip as the owner sees it. The share token is included so the owner can copy the link. */
export interface Trip {
  id: string;
  title: string;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  visibility: TripVisibility;
  shareToken: string;
  createdAt: string;
  updatedAt: string;
}

/** Shape of a `trips` row as returned by the session client. Validated before mapping. */
export const tripRowSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  start_date: z.string().nullable(),
  end_date: z.string().nullable(),
  visibility: z.enum(TRIP_VISIBILITIES),
  share_token: z.string().length(32),
  created_at: z.string(),
  updated_at: z.string(),
});

export type TripRow = z.infer<typeof tripRowSchema>;

export function mapTripRow(row: TripRow): Trip {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    startDate: row.start_date,
    endDate: row.end_date,
    visibility: row.visibility,
    shareToken: row.share_token,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
