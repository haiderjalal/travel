import { describe, expect, it } from "vitest";

import { DEFAULT_PAGE_SIZE, destinationListQuerySchema, escapeLikePattern, MAX_PAGE_SIZE } from "@/lib/destinations/listQuery";

describe("destinationListQuerySchema", () => {
  it("applies defaults when no parameters are given", () => {
    expect(destinationListQuerySchema.parse({})).toEqual({
      q: undefined,
      region: undefined,
      page: 1,
      pageSize: DEFAULT_PAGE_SIZE,
    });
  });

  it("parses numeric parameters that arrive as strings", () => {
    const parsed = destinationListQuerySchema.parse({ page: "3", pageSize: "24" });
    expect(parsed.page).toBe(3);
    expect(parsed.pageSize).toBe(24);
  });

  it("caps the page size", () => {
    expect(destinationListQuerySchema.safeParse({ pageSize: String(MAX_PAGE_SIZE + 1) }).success).toBe(false);
  });

  it("rejects a zero or negative page", () => {
    expect(destinationListQuerySchema.safeParse({ page: "0" }).success).toBe(false);
    expect(destinationListQuerySchema.safeParse({ page: "-2" }).success).toBe(false);
  });

  it("treats a blank search as no search", () => {
    expect(destinationListQuerySchema.parse({ q: "   " }).q).toBeUndefined();
  });

  it("rejects a region that is not a slug", () => {
    expect(destinationListQuerySchema.safeParse({ region: "Gilgit Baltistan" }).success).toBe(false);
  });
});

describe("escapeLikePattern", () => {
  it("escapes percent, underscore and backslash", () => {
    expect(escapeLikePattern("100% _ \\")).toBe("100\\% \\_ \\\\");
  });
});
