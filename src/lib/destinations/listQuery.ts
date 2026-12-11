import { z } from "zod";

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Bounds every list request so a client cannot ask for an unbounded page. */
export const MAX_PAGE_SIZE = 48;
export const DEFAULT_PAGE_SIZE = 12;

/** Slugs are lowercase words joined by hyphens; anything else is rejected before a query. */
export const destinationSlugSchema = z.string().regex(SLUG_PATTERN).max(80);

export const destinationListQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .max(80)
    .transform((value) => (value === "" ? undefined : value))
    .optional(),
  region: destinationSlugSchema.optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});

export type DestinationListQuery = z.infer<typeof destinationListQuerySchema>;

/** Escapes LIKE wildcards so a search for "100%" matches the literal text. */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}
