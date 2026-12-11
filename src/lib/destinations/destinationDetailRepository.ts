import { z } from "zod";

import { destinationSlugSchema } from "@/lib/destinations/listQuery";
import { invokeRpcValue, type RpcCaller } from "@/lib/supabase/rpc";

const localizedNameSchema = z.object({
  nameEn: z.string(),
  nameUr: z.string().nullable(),
});

const attractionSchema = z.object({
  id: z.string(),
  nameEn: z.string(),
  nameUr: z.string().nullable(),
  descriptionEn: z.string().nullable(),
  descriptionUr: z.string().nullable(),
  category: z.string(),
  openingHours: z.record(z.string(), z.unknown()),
  contactPhone: z.string().nullable(),
  contactWebsite: z.string().nullable(),
  // Shown whatever the status; the page labels unverified entries.
  verificationStatus: z.enum(["unverified", "verified"]),
});

const mediaSchema = z.object({
  storagePath: z.string(),
  altEn: z.string(),
  altUr: z.string().nullable(),
  licence: z.string(),
  attribution: z.string().nullable(),
});

const detailSchema = z.object({
  id: z.string(),
  slug: z.string(),
  nameEn: z.string(),
  nameUr: z.string().nullable(),
  descriptionEn: z.string().nullable(),
  descriptionUr: z.string().nullable(),
  latitude: z.number(),
  longitude: z.number(),
  publishedAt: z.string(),
  region: localizedNameSchema.extend({ slug: z.string() }),
  attractions: z.array(attractionSchema),
  media: z.array(mediaSchema),
  tags: z.array(localizedNameSchema.extend({ slug: z.string() })),
});

export type DestinationDetail = z.infer<typeof detailSchema>;
export type DestinationAttraction = z.infer<typeof attractionSchema>;
export type DestinationMedia = z.infer<typeof mediaSchema>;

/**
 * Loads one published destination. Returns null for drafts, archived entries and
 * unknown slugs, so callers can show a not-found page without a second query.
 */
export async function getPublishedDestinationDetail(
  rpc: RpcCaller,
  slug: string,
): Promise<DestinationDetail | null> {
  const parsedSlug = destinationSlugSchema.parse(slug);
  const document = await invokeRpcValue<unknown>(rpc, "get_published_destination_detail", {
    p_slug: parsedSlug,
  });

  if (document === null) {
    return null;
  }

  const result = detailSchema.safeParse(document);
  if (!result.success) {
    throw new Error("Destination detail returned an unexpected shape.");
  }
  return result.data;
}
