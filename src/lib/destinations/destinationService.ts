import { destinationListQuerySchema, type DestinationListQuery } from "@/lib/destinations/listQuery";
import type { DestinationListResult } from "@/lib/destinations/destinationRepository";

/** The part of the repository the listing needs. Kept narrow so it can be faked in tests. */
export interface DestinationListSource {
  listPublished(query: DestinationListQuery): Promise<DestinationListResult>;
}

const DEFAULT_QUERY: DestinationListQuery = destinationListQuerySchema.parse({});

/**
 * Turns raw search parameters into a bounded query. Invalid parameters fall back
 * to the first page with no filters, so a mistyped link still loads a useful page.
 */
export function parseDestinationListQuery(rawParams: unknown): DestinationListQuery {
  const parsed = destinationListQuerySchema.safeParse(rawParams);
  return parsed.success ? parsed.data : DEFAULT_QUERY;
}

export function listPublishedDestinations(
  source: DestinationListSource,
  rawParams: unknown,
): Promise<DestinationListResult> {
  return source.listPublished(parseDestinationListQuery(rawParams));
}
