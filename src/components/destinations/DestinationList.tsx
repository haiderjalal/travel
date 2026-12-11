import Link from "next/link";

import type { DestinationSummary } from "@/lib/destinations/destinationRepository";
import type { Locale } from "@/lib/i18n/locales";

interface DestinationListProps {
  items: readonly DestinationSummary[];
  locale: Locale;
  label: string;
  emptyMessage: string;
}

/** Shows published destinations. Names follow the page language, falling back to English. */
export function DestinationList({ items, locale, label, emptyMessage }: DestinationListProps): React.JSX.Element {
  if (items.length === 0) {
    return <p className="text-text-muted">{emptyMessage}</p>;
  }

  return (
    <ul aria-label={label} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <li key={item.id} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-6">
          <h2 className="text-lg font-semibold text-text">
            <Link href={`/${locale}/destinations/${item.slug}`} className="text-primary underline">
              {locale === "ur" && item.nameUr ? item.nameUr : item.nameEn}
            </Link>
          </h2>
          <p className="text-sm text-text-muted">{item.regionNameEn}</p>
        </li>
      ))}
    </ul>
  );
}
