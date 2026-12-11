import type { Dictionary } from "@/lib/i18n/dictionaries";

interface HeroSectionProps {
  dictionary: Dictionary;
}

/**
 * Static hero with a decorative mountain silhouette drawn in SVG. It needs no
 * photos (licensed media is not chosen yet) and no animation, so it is fast on
 * slow networks and has no motion to disable for reduced-motion users.
 */
export function HeroSection({ dictionary }: HeroSectionProps): React.JSX.Element {
  return (
    <section className="relative isolate overflow-hidden border-b border-border bg-surface">
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 1200 320"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 -z-10 h-full w-full"
      >
        <path d="M0 320 L0 210 L140 120 L260 190 L420 70 L560 170 L700 90 L860 200 L1000 110 L1200 220 L1200 320 Z" className="fill-primary" opacity="0.14" />
        <path d="M0 320 L0 250 L180 170 L330 240 L520 150 L700 240 L880 160 L1060 250 L1200 200 L1200 320 Z" className="fill-primary" opacity="0.28" />
      </svg>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-16 sm:px-6 sm:py-24">
        <p className="text-sm font-medium text-text-muted">{dictionary.tagline}</p>
        <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-primary sm:text-6xl">
          {dictionary.home.title}
        </h1>
        <p className="max-w-2xl text-lg leading-relaxed text-text sm:text-xl">{dictionary.home.intro}</p>
      </div>
    </section>
  );
}
