import { z } from "zod";

import { MEDIA_BUCKETS } from "@/lib/media/mediaPolicy";

/**
 * Storage paths are lowercase segments with a known image extension. Dots are
 * allowed only as the extension, so `..` traversal cannot be expressed.
 */
const STORAGE_PATH_PATTERN = /^[a-z0-9][a-z0-9_-]*(\/[a-z0-9][a-z0-9_-]*)*\.(jpe?g|png|webp)$/;

const trimmedText = (max: number): z.ZodString => z.string().trim().min(1).max(max);

export const destinationMediaInputSchema = z.object({
  storagePath: z.string().max(300).regex(STORAGE_PATH_PATTERN),
  altEn: trimmedText(250),
  altUr: trimmedText(250).nullable().default(null),
  licence: trimmedText(120),
  attribution: trimmedText(240).nullable().default(null),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

export type DestinationMediaInput = z.input<typeof destinationMediaInputSchema>;

/**
 * Builds the public URL of a stored destination image. The Supabase URL is passed
 * in, not read here, so the function stays pure and testable.
 */
export function buildPublicMediaUrl(supabaseUrl: string, storagePath: string): string {
  const path = z.string().max(300).regex(STORAGE_PATH_PATTERN).parse(storagePath);
  const base = supabaseUrl.replace(/\/+$/, "");
  return `${base}/storage/v1/object/public/${MEDIA_BUCKETS.public}/${path}`;
}

/**
 * Like buildPublicMediaUrl, but returns null for a stored path that fails the
 * rules, so one bad row cannot break the whole destination page.
 */
export function toPublicMediaUrl(supabaseUrl: string, storagePath: string): string | null {
  const parsed = z.string().max(300).regex(STORAGE_PATH_PATTERN).safeParse(storagePath);
  return parsed.success ? buildPublicMediaUrl(supabaseUrl, parsed.data) : null;
}
