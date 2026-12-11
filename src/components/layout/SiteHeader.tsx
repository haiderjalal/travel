import Link from "next/link";

import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import type { Dictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/locales";

interface SiteHeaderProps {
  locale: Locale;
  dictionary: Dictionary;
}

interface NavItem {
  href: string;
  label: string;
}

/**
 * Server Component. Navigation is a native <details> disclosure on small
 * screens, so the menu works without JavaScript and is keyboard accessible.
 */
export function SiteHeader({ locale, dictionary }: SiteHeaderProps): React.JSX.Element {
  // Only routes that exist are linked. Destinations, journal and community are
  // added here when their pages ship, so no navigation item leads to a 404.
  const items: NavItem[] = [{ href: `/${locale}`, label: dictionary.nav.home }];

  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href={`/${locale}`} className="text-xl font-semibold text-primary">
          {dictionary.siteName}
        </Link>

        <nav aria-label={dictionary.menuLabel} className="hidden md:block">
          <ul className="flex items-center gap-6">
            {items.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="text-text hover:text-primary">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <details className="relative md:hidden">
          <summary className="cursor-pointer list-none rounded-md border border-border px-3 py-2 text-text">
            {dictionary.menuLabel}
          </summary>
          <nav
            aria-label={dictionary.menuLabel}
            className="absolute inset-x-0 end-0 mt-2 min-w-48 rounded-md border border-border bg-surface p-2 shadow-sm"
          >
            <ul className="flex flex-col">
              {items.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="block rounded-md px-3 py-2 text-text hover:bg-background">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </details>

        <div className="flex items-center gap-2">
          <LanguageSwitcher dictionary={dictionary} />
          <ThemeToggle dictionary={dictionary} />
        </div>
      </div>
    </header>
  );
}
