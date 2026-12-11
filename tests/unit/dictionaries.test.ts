import { describe, expect, it } from "vitest";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { DEFAULT_LOCALE, LOCALE_DIRECTION, LOCALES, isLocale } from "@/lib/i18n/locales";

/** Flattens nested dictionary keys so both locales can be compared key by key. */
function flattenKeys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) {
    return [prefix];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    flattenKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe("locales", () => {
  it("accepts supported locales only", () => {
    expect(isLocale("en")).toBe(true);
    expect(isLocale("ur")).toBe(true);
    expect(isLocale("fr")).toBe(false);
    expect(isLocale("")).toBe(false);
  });

  it("marks Urdu as right-to-left and English as left-to-right", () => {
    expect(LOCALE_DIRECTION.ur).toBe("rtl");
    expect(LOCALE_DIRECTION.en).toBe("ltr");
  });

  it("uses English as the default locale", () => {
    expect(DEFAULT_LOCALE).toBe("en");
  });
});

describe("dictionaries", () => {
  it("have identical keys in every locale", () => {
    const english = flattenKeys(getDictionary("en")).sort();
    const urdu = flattenKeys(getDictionary("ur")).sort();

    expect(urdu).toEqual(english);
  });

  it("have no empty strings", () => {
    for (const locale of LOCALES) {
      const dictionary = getDictionary(locale);
      for (const key of flattenKeys(dictionary)) {
        const value = key
          .split(".")
          .reduce<unknown>((node, part) => (node as Record<string, unknown>)[part], dictionary);
        expect(value, `${locale}.${key}`).not.toBe("");
      }
    }
  });
});
