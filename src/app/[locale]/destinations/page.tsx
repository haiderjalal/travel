import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { DestinationList } from "@/components/destinations/DestinationList";
import { createDestinationRepository } from "@/lib/destinations/destinationRepository";
import { listPublishedDestinations, parseDestinationListQuery } from "@/lib/destinations/destinationService";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isLocale } from "@/lib/i18n/locales";
import { getServerRpc } from "@/lib/supabase/serverRpc";

type SearchParams = Record<string, string | string[] | undefined>;

interface DestinationsPageProps {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
}

export async function generateMetadata({ params }: DestinationsPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const { destinations } = getDictionary(locale);

  return {
    title: destinations.heading,
    description: destinations.intro,
    alternates: {
      canonical: `/${locale}/destinations`,
      languages: { en: "/en/destinations", ur: "/ur/destinations" },
    },
  };
}

export default async function DestinationsPage({
  params,
  searchParams,
}: DestinationsPageProps): Promise<React.JSX.Element> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const { destinations } = getDictionary(locale);
  const rawParams = await searchParams;
  const query = parseDestinationListQuery(rawParams);
  const result = await listPublishedDestinations(createDestinationRepository(getServerRpc()), rawParams);
  const pageCount = Math.max(1, Math.ceil(result.total / result.pageSize));

  const pageHref = (page: number): string => {
    const linkParams = new URLSearchParams();
    if (query.q) linkParams.set("q", query.q);
    if (query.region) linkParams.set("region", query.region);
    linkParams.set("page", String(page));
    return `/${locale}/destinations?${linkParams.toString()}`;
  };

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6">
      <h1 className="mb-2 text-3xl font-semibold text-primary">{destinations.heading}</h1>
      <p className="mb-8 max-w-2xl text-text-muted">{destinations.intro}</p>

      <form method="get" role="search" className="mb-8 flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor="destination-search" className="text-sm font-medium text-text">
            {destinations.searchLabel}
          </label>
          <input
            id="destination-search"
            name="q"
            type="search"
            maxLength={80}
            defaultValue={query.q ?? ""}
            className="rounded-md border border-border bg-surface px-3 py-2 text-text"
          />
        </div>
        <button type="submit" className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground">
          {destinations.searchButton}
        </button>
      </form>

      <DestinationList
        items={result.items}
        locale={locale}
        label={destinations.resultsLabel}
        emptyMessage={destinations.empty}
      />

      {pageCount > 1 ? (
        <nav aria-label={destinations.pagination} className="mt-8 flex items-center justify-between gap-4">
          {query.page > 1 ? (
            <Link href={pageHref(query.page - 1)} className="text-primary underline">
              {destinations.previous}
            </Link>
          ) : (
            <span />
          )}
          <span className="text-sm text-text-muted">
            {destinations.pageStatus.replace("{page}", String(query.page)).replace("{pages}", String(pageCount))}
          </span>
          {result.hasNextPage ? (
            <Link href={pageHref(query.page + 1)} className="text-primary underline">
              {destinations.next}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </main>
  );
}
