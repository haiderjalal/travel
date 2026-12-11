import { Map, Mountain, Route, Users, Compass, BookOpen } from "lucide-react";
import type { ComponentType } from "react";

import { FEATURE_KEYS, type Dictionary, type FeatureKey } from "@/lib/i18n/dictionaries";

interface FeatureGridProps {
  dictionary: Dictionary;
}

type IconComponent = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;

/** One icon per feature. Icons are decorative; the title carries the meaning. */
const FEATURE_ICONS: Record<FeatureKey, IconComponent> = {
  explore: Compass,
  weather: Mountain,
  routes: Route,
  journal: BookOpen,
  activities: Map,
  partners: Users,
};

/** Lists what the platform will offer. Every card is labelled "Coming soon" because none ship yet. */
export function FeatureGrid({ dictionary }: FeatureGridProps): React.JSX.Element {
  const { heading, comingSoon, items } = dictionary.home.features;

  return (
    <section aria-labelledby="features-heading" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
      <h2 id="features-heading" className="mb-8 text-2xl font-semibold text-primary sm:text-3xl">
        {heading}
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURE_KEYS.map((key) => {
          const Icon = FEATURE_ICONS[key];
          return (
            <li key={key} className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-6">
              <div className="flex items-center justify-between gap-3">
                <Icon aria-hidden={true} className="size-6 text-primary" />
                <span className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
                  {comingSoon}
                </span>
              </div>
              <h3 className="text-lg font-semibold text-text">{items[key].title}</h3>
              <p className="text-text-muted">{items[key].body}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
