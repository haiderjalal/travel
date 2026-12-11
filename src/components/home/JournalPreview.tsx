import type { Dictionary } from "@/lib/i18n/dictionaries";

interface JournalPreviewProps {
  dictionary: Dictionary;
}

/** Fixed sample coordinates on a simple grid. Not geographic data, so it never implies a real place. */
const SAMPLE_STOPS: readonly { x: number; y: number }[] = [
  { x: 40, y: 150 },
  { x: 120, y: 70 },
  { x: 230, y: 110 },
  { x: 300, y: 40 },
];

/**
 * Journal preview with a fixed sample route. It is illustrative only, labelled as
 * such, and uses no user data. The stop list repeats the map for screen readers.
 */
export function JournalPreview({ dictionary }: JournalPreviewProps): React.JSX.Element {
  const copy = dictionary.home.journalPreview;

  return (
    <section aria-labelledby="journal-preview-heading" className="border-t border-border bg-surface">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-2 md:items-center">
        <div className="space-y-4">
          <h2 id="journal-preview-heading" className="text-2xl font-semibold text-primary sm:text-3xl">
            {copy.heading}
          </h2>
          <p className="text-text">{copy.body}</p>
          <p className="text-sm text-text-muted">{copy.demoNote}</p>
        </div>

        <figure className="rounded-lg border border-border bg-background p-4">
          <svg
            role="img"
            aria-label={copy.mapLabel}
            viewBox="0 0 340 190"
            className="h-auto w-full"
          >
            <polyline
              points={SAMPLE_STOPS.map((stop) => `${stop.x},${stop.y}`).join(" ")}
              fill="none"
              className="fill-none stroke-primary"
              strokeWidth="3"
              strokeDasharray="8 6"
            />
            {SAMPLE_STOPS.map((stop, index) => (
              <g key={index}>
                <circle cx={stop.x} cy={stop.y} r="13" className="fill-primary" />
                <text
                  x={stop.x}
                  y={stop.y + 5}
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="600"
                  className="fill-primary-foreground"
                >
                  {index + 1}
                </text>
              </g>
            ))}
          </svg>
          <ol className="mt-4 grid gap-1 text-sm text-text-muted sm:grid-cols-2">
            {SAMPLE_STOPS.map((_, index) => (
              <li key={index}>
                {copy.stopLabel} {index + 1}
              </li>
            ))}
          </ol>
        </figure>
      </div>
    </section>
  );
}
