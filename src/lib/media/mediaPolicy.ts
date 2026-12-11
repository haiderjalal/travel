/** Storage bucket identifiers. Keep in step with supabase/migrations/0005_storage_buckets.sql. */
export const MEDIA_BUCKETS = {
  public: "public-media",
  private: "private-media",
} as const;

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export type ImageType = "image/jpeg" | "image/png" | "image/webp";

export const ALLOWED_IMAGE_TYPES: readonly ImageType[] = ["image/jpeg", "image/png", "image/webp"];

/**
 * Identifies an image from its leading bytes. The declared Content-Type and the
 * file name are client-controlled, so the signature is the source of truth.
 */
export function detectImageType(bytes: Uint8Array): ImageType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export type UploadRejection = "empty" | "too_large" | "unsupported_type" | "type_mismatch";

/**
 * Checks size and content before anything is stored. The declared type must
 * match the detected signature, so a renamed file cannot pass as an image.
 */
export function validateImageUpload(
  bytes: Uint8Array,
  declaredMimeType: string,
): { ok: true; type: ImageType } | { ok: false; reason: UploadRejection } {
  if (bytes.length === 0) {
    return { ok: false, reason: "empty" };
  }
  if (bytes.length > MAX_UPLOAD_BYTES) {
    return { ok: false, reason: "too_large" };
  }
  const detected = detectImageType(bytes);
  if (detected === null) {
    return { ok: false, reason: "unsupported_type" };
  }
  if (declaredMimeType !== detected) {
    return { ok: false, reason: "type_mismatch" };
  }
  return { ok: true, type: detected };
}
