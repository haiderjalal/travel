import Image from "next/image";

import type { DestinationMedia } from "@/lib/destinations/destinationDetailRepository";
import type { Locale } from "@/lib/i18n/locales";
import { toPublicMediaUrl } from "@/lib/media/destinationMedia";

export interface GalleryLabels {
  heading: string;
  licence: string;
  attribution: string;
}

interface DestinationGalleryProps {
  media: readonly DestinationMedia[];
  supabaseUrl: string;
  locale: Locale;
  labels: GalleryLabels;
}

/**
 * Shows destination photos with alt text and their licence. Photos whose stored
 * path fails validation are left out rather than shown with a broken link.
 */
export function DestinationGallery({ media, supabaseUrl, locale, labels }: DestinationGalleryProps): React.JSX.Element | null {
  const photos = media.flatMap((item) => {
    const src = toPublicMediaUrl(supabaseUrl, item.storagePath);
    return src ? [{ item, src }] : [];
  });
  if (photos.length === 0) return null;

  return (
    <section aria-labelledby="photos-heading" className="mb-10">
      <h2 id="photos-heading" className="mb-6 text-2xl font-semibold text-primary">
        {labels.heading}
      </h2>
      <ul className="grid gap-6 sm:grid-cols-2">
        {photos.map(({ item, src }) => (
          <li key={src} className="flex flex-col gap-2">
            <div className="relative aspect-video overflow-hidden rounded-lg bg-border">
              <Image
                src={src}
                alt={locale === "ur" && item.altUr ? item.altUr : item.altEn}
                fill
                sizes="(min-width: 640px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
            <p className="text-xs text-text-muted">
              {labels.licence}: {item.licence}
            </p>
            {item.attribution ? (
              <p className="text-xs text-text-muted">
                {labels.attribution}: {item.attribution}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
