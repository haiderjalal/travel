import { describe, expect, it } from "vitest";

import { toSafeExternalUrl } from "@/lib/destinations/safeUrl";

describe("toSafeExternalUrl", () => {
  it("keeps an https address", () => {
    expect(toSafeExternalUrl("https://example.com/tours")).toBe("https://example.com/tours");
  });

  it("keeps an http address", () => {
    expect(toSafeExternalUrl("http://example.com")).toBe("http://example.com/");
  });

  it("refuses a javascript: address", () => {
    expect(toSafeExternalUrl("javascript:alert(1)")).toBeNull();
  });

  it("refuses a data: address", () => {
    expect(toSafeExternalUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
  });

  it("refuses text that is not a URL", () => {
    expect(toSafeExternalUrl("not a site")).toBeNull();
  });

  it("treats missing and blank values as absent", () => {
    expect(toSafeExternalUrl(null)).toBeNull();
    expect(toSafeExternalUrl("   ")).toBeNull();
  });
});
