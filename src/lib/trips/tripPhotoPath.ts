import { z } from "zod";

const PHOTO_EXTENSIONS = ["jpg", "jpeg", "png", "webp"] as const;

const tripIdSchema = z.uuid();

/**
 * Builds the storage path for a new trip photo: "<trip_id>/<random id>.<ext>".
 * The random name means the uploaded file's own name is never trusted or used.
 * The database only accepts paths under the owner's trip folder (migration 0016).
 */
export function buildTripPhotoPath(tripId: string, extension: string): string {
  const parsedTripId = tripIdSchema.parse(tripId);
  const parsedExtension = z.enum(PHOTO_EXTENSIONS).parse(extension.toLowerCase());
  return `${parsedTripId}/${crypto.randomUUID()}.${parsedExtension}`;
}
