/** Supported UI locales. Adding one requires a dictionary and a route check. */
export const LOCALES = ["en", "ur"] as const;

export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";

/** Urdu is right-to-left; the document `dir` attribute follows this map. */
export const LOCALE_DIRECTION: Readonly<Record<Locale, "ltr" | "rtl">> = {
  en: "ltr",
  ur: "rtl",
};

export function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}
