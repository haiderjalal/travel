"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import type { Dictionary } from "@/lib/i18n/dictionaries";
import { DEFAULT_LOCALE, LOCALES, type Locale, isLocale } from "@/lib/i18n/locales";

interface LanguageSwitcherProps {
  dictionary: Dictionary;
}

/**
 * Client Component: needs the current pathname to keep the visitor on the
 * same page when switching language. The other locale is derived from the
 * first path segment, so this only swaps the locale prefix.
 */
export function LanguageSwitcher({ dictionary }: LanguageSwitcherProps): React.JSX.Element {
  const pathname = usePathname();
  const segments = pathname.split("/");
  const current = segments[1];
  const currentLocale: Locale = current && isLocale(current) ? current : DEFAULT_LOCALE;
  const otherLocale = LOCALES.find((locale) => locale !== currentLocale) ?? DEFAULT_LOCALE;

  segments[1] = otherLocale;
  const href = segments.join("/") || `/${otherLocale}`;

  return (
    <Link
      href={href}
      hrefLang={otherLocale}
      lang={otherLocale}
      aria-label={`${dictionary.languageSwitch.label}: ${dictionary.languageSwitch.target}`}
      className="rounded-md border border-border px-3 py-2 text-sm font-medium text-text hover:bg-background"
    >
      {dictionary.languageSwitch.target}
    </Link>
  );
}
