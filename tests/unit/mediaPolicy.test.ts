import { describe, expect, it } from "vitest";

import { detectImageType, MAX_UPLOAD_BYTES, validateImageUpload } from "@/lib/media/mediaPolicy";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
const TEXT = new TextEncoder().encode("<script>alert(1)</script>");

describe("detectImageType", () => {
  it("identifies JPEG, PNG and WebP from their signatures", () => {
    expect(detectImageType(JPEG)).toBe("image/jpeg");
    expect(detectImageType(PNG)).toBe("image/png");
    expect(detectImageType(WEBP)).toBe("image/webp");
  });

  it("returns null for anything else, including markup", () => {
    expect(detectImageType(TEXT)).toBeNull();
  });
});

describe("validateImageUpload", () => {
  it("accepts a real image whose declared type matches its content", () => {
    expect(validateImageUpload(PNG, "image/png")).toEqual({ ok: true, type: "image/png" });
  });

  it("rejects an image whose declared type does not match its content", () => {
    expect(validateImageUpload(PNG, "image/jpeg")).toEqual({ ok: false, reason: "type_mismatch" });
  });

  it("rejects a script renamed to look like an image", () => {
    expect(validateImageUpload(TEXT, "image/png")).toEqual({ ok: false, reason: "unsupported_type" });
  });

  it("rejects empty files", () => {
    expect(validateImageUpload(new Uint8Array(0), "image/png")).toEqual({ ok: false, reason: "empty" });
  });

  it("rejects files over the size limit", () => {
    const oversized = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    oversized.set(JPEG, 0);
    expect(validateImageUpload(oversized, "image/jpeg")).toEqual({ ok: false, reason: "too_large" });
  });
});
