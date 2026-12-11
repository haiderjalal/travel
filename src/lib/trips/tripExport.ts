import { z } from "zod";

/** One photo reference in an export. The file itself is not included. */
const exportPhotoSchema = z.object({
  storagePath: z.string(),
  altText: z.string(),
  sortOrder: z.number().int().min(0),
});

const exportEntrySchema = z.object({
  id: z.uuid(),
  position: z.number().int().min(0),
  title: z.string(),
  story: z.string().nullable(),
  activity: z.string().nullable(),
  occurredAt: z.string().nullable(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  photos: z.array(exportPhotoSchema),
});

const exportTripSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  visibility: z.enum(["private", "unlisted", "public"]),
  createdAt: z.string(),
  updatedAt: z.string(),
  entries: z.array(exportEntrySchema),
});

/** The complete export document. Validated on the way out of the database. */
export const tripExportSchema = z.array(exportTripSchema);

export type TripExport = z.infer<typeof tripExportSchema>;
