"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n/locales";

interface LocaleErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Shown when a route throws. The raw error is never rendered: it can contain
 * internal details, so only a friendly message and a retry action appear.
 */
export default function LocaleError({ reset }: LocaleErrorProps): React.JSX.Element {
  const params = useParams<{ locale?: string }>();
  const requested = params.locale;
  const locale = requested && isLocale(requested) ? requested : DEFAULT_LOCALE;
  const dictionary = getDictionary(locale);

  return (
    <main role="alert" className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-semibold text-primary">{dictionary.error.title}</h1>
      <p className="text-text-muted">{dictionary.error.body}</p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className="rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground"
        >
          {dictionary.error.retry}
        </button>
        <Link href={`/${locale}`} className="rounded-md border border-border px-4 py-2 text-text">
          {dictionary.notFound.backHome}
        </Link>
      </div>
    </main>
  );
}
