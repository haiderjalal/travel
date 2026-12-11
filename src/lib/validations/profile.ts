import { z } from "zod";

/**
 * Fields a signed-in user may change on their own profile. Matches the column
 * grants in supabase/migrations/0002_profiles.sql; anything else is rejected.
 * Input is normalised before the database sees it, but the table constraints
 * remain the final check.
 */
export const updateProfileSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1, "Enter a display name.")
      .max(80, "Display name must be 80 characters or fewer."),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_]{3,30}$/, "Usernames use 3 to 30 letters, numbers or underscores."),
    preferredLocale: z.enum(["en", "ur"]),
  })
  .partial()
  .strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
