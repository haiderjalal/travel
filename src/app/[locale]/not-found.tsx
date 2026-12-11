import Link from "next/link";
import { locale as rootLocale } from "next/root-params";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { DEFAULT_LOCALE, isLocale } from "@/lib/i18n/locales";

export default async function NotFound(): Promise<React.JSX.Element> {
  const requested = await rootLocale();
  const locale = requested && isLocale(requested) ? requested : DEFAULT_LOCALE;
  const dictionary = getDictionary(locale);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-semibold text-primary">{dictionary.notFound.title}</h1>
      <p className="text-text-muted">{dictionary.notFound.body}</p>
      <div>
        <Link
          href={`/${locale}`}
          className="inline-block rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground"
        >
          {dictionary.notFound.backHome}
        </Link>
      </div>
    </main>
  );
}
