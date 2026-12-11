import { describe, expect, it } from "vitest";

import type { DestinationListResult } from "@/lib/destinations/destinationRepository";
import {
  listPublishedDestinations,
  parseDestinationListQuery,
  type DestinationListSource,
} from "@/lib/destinations/destinationService";
import type { DestinationListQuery } from "@/lib/destinations/listQuery";

describe("parseDestinationListQuery", () => {
  it("uses the first page with no filters when no parameters are given", () => {
    expect(parseDestinationListQuery({})).toEqual({ q: undefined, region: undefined, page: 1, pageSize: 12 });
  });

  it("reads page and search text from strings", () => {
    const query = parseDestinationListQuery({ q: " Hunza ", page: "3" });
    expect(query.q).toBe("Hunza");
    expect(query.page).toBe(3);
  });

  it("falls back to the first page for a page number that is not valid", () => {
    expect(parseDestinationListQuery({ q: "Swat", page: "-4" })).toEqual({
      q: undefined,
      region: undefined,
      page: 1,
      pageSize: 12,
    });
  });

  it("falls back for a search term that is too long", () => {
    expect(parseDestinationListQuery({ q: "x".repeat(200) }).q).toBeUndefined();
  });
});

describe("listPublishedDestinations", () => {
  it("passes the parsed query to the source", async () => {
    const seen: DestinationListQuery[] = [];
    const empty: DestinationListResult = { items: [], total: 0, page: 2, pageSize: 12, hasNextPage: false };
    const source: DestinationListSource = {
      async listPublished(query) {
        seen.push(query);
        return empty;
      },
    };

    await expect(listPublishedDestinations(source, { page: "2" })).resolves.toEqual(empty);
    expect(seen[0]?.page).toBe(2);
  });
});
