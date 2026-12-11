import type { DestinationAttraction } from "@/lib/destinations/destinationDetailRepository";
import { toSafeExternalUrl } from "@/lib/destinations/safeUrl";
import type { Locale } from "@/lib/i18n/locales";

export interface AttractionLabels {
  verified: string;
  unverified: string;
  phone: string;
  website: string;
  empty: string;
}

interface AttractionListProps {
  attractions: readonly DestinationAttraction[];
  locale: Locale;
  labels: AttractionLabels;
}

/**
 * Lists attractions with their verification state shown in words, never by colour
 * alone. Website links are only rendered when the address is http or https.
 */
export function AttractionList({ attractions, locale, labels }: AttractionListProps): React.JSX.Element {
  if (attractions.length === 0) {
    return <p className="text-text-muted">{labels.empty}</p>;
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {attractions.map((attraction) => {
        const website = toSafeExternalUrl(attraction.contactWebsite);
        const useUrdu = locale === "ur" && attraction.nameUr !== null;
        const description = locale === "ur" && attraction.descriptionUr ? attraction.descriptionUr : attraction.descriptionEn;
        return (
          <li key={attraction.id} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-6">
            <h3 className="text-lg font-semibold text-text">{useUrdu ? attraction.nameUr : attraction.nameEn}</h3>
            <p className="text-sm font-medium text-text-muted">
              {attraction.verificationStatus === "verified" ? labels.verified : labels.unverified}
            </p>
            {description ? <p className="text-text-muted">{description}</p> : null}
            {attraction.contactPhone ? (
              <p className="text-sm text-text">
                {labels.phone}: {attraction.contactPhone}
              </p>
            ) : null}
            {website ? (
              <p className="text-sm">
                <a href={website} rel="noopener noreferrer" className="text-primary underline">
                  {labels.website}
                </a>
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
