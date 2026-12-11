import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { AttractionList } from "@/components/destinations/AttractionList";
import { DestinationGallery } from "@/components/destinations/DestinationGallery";
import { getPublishedDestinationDetail, type DestinationDetail } from "@/lib/destinations/destinationDetailRepository";
import { destinationSlugSchema } from "@/lib/destinations/listQuery";
import { getPublicEnv } from "@/lib/env/publicEnv";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { isLocale, type Locale } from "@/lib/i18n/locales";
import { getServerRpc } from "@/lib/supabase/serverRpc";

interface DestinationPageProps {
  params: Promise<{ locale: string; slug: string }>;
}

interface ResolvedDestination {
  locale: Locale;
  slug: string;
  detail: DestinationDetail;
}

/** Validates the route, then loads the destination. Anything not published is a 404. */
async function resolveDestination(params: DestinationPageProps["params"]): Promise<ResolvedDestination> {
  const { locale, slug } = await params;
  const parsedSlug = destinationSlugSchema.safeParse(slug);
  if (!isLocale(locale) || !parsedSlug.success) {
    notFound();
  }

  const detail = await getPublishedDestinationDetail(getServerRpc(), parsedSlug.data);
  if (detail === null) {
    notFound();
  }
  return { locale, slug: parsedSlug.data, detail };
}

/** Uses the Urdu text on Urdu pages when it exists, otherwise English. */
function localized(locale: Locale, english: string, urdu: string | null): string {
  return locale === "ur" && urdu ? urdu : english;
}

export async function generateMetadata({ params }: DestinationPageProps): Promise<Metadata> {
  const { locale, slug, detail } = await resolveDestination(params);
  const name = localized(locale, detail.nameEn, detail.nameUr);

  return {
    title: name,
    description: localized(locale, detail.descriptionEn ?? detail.nameEn, detail.descriptionUr),
    alternates: {
      canonical: `/${locale}/destinations/${slug}`,
      languages: { en: `/en/destinations/${slug}`, ur: `/ur/destinations/${slug}` },
    },
  };
}

export default async function DestinationDetailPage({ params }: DestinationPageProps): Promise<React.JSX.Element> {
  const { locale, detail } = await resolveDestination(params);
  const { destinationDetail } = getDictionary(locale);
  const name = localized(locale, detail.nameEn, detail.nameUr);
  const description = localized(locale, detail.descriptionEn ?? "", detail.descriptionUr);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6">
      <p className="mb-6">
        <Link href={`/${locale}/destinations`} className="text-primary underline">
          {destinationDetail.backToList}
        </Link>
      </p>

      <h1 className="mb-2 text-3xl font-semibold text-primary">{name}</h1>
      <p className="mb-6 text-text-muted">
        {destinationDetail.regionLabel}: {localized(locale, detail.region.nameEn, detail.region.nameUr)}
      </p>
      {description ? <p className="mb-8 max-w-2xl text-text">{description}</p> : null}

      {detail.tags.length > 0 ? (
        <ul aria-label={destinationDetail.tagsLabel} className="mb-10 flex flex-wrap gap-2">
          {detail.tags.map((tag) => (
            <li key={tag.slug} className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
              {localized(locale, tag.nameEn, tag.nameUr)}
            </li>
          ))}
        </ul>
      ) : null}

      <DestinationGallery
        media={detail.media}
        supabaseUrl={getPublicEnv().NEXT_PUBLIC_SUPABASE_URL}
        locale={locale}
        labels={{
          heading: destinationDetail.photosHeading,
          licence: destinationDetail.licence,
          attribution: destinationDetail.attribution,
        }}
      />

      <section aria-labelledby="attractions-heading">
        <h2 id="attractions-heading" className="mb-6 text-2xl font-semibold text-primary">
          {destinationDetail.attractionsHeading}
        </h2>
        <AttractionList
          attractions={detail.attractions}
          locale={locale}
          labels={{
            verified: destinationDetail.verified,
            unverified: destinationDetail.unverified,
            phone: destinationDetail.phone,
            website: destinationDetail.website,
            empty: destinationDetail.noAttractions,
          }}
        />
      </section>
    </main>
  );
}
