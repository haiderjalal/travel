import type { Metadata } from "next";

import { notFound } from "next/navigation";

import { getDictionary } from "@/lib/i18n/dictionaries";
import { isLocale } from "@/lib/i18n/locales";

interface HomePageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: HomePageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const dictionary = getDictionary(locale);

  return {
    title: dictionary.home.title,
    description: dictionary.home.intro,
    alternates: {
      canonical: `/${locale}`,
      languages: { en: "/en", ur: "/ur" },
    },
  };
}

export default async function HomePage({ params }: HomePageProps): Promise<React.JSX.Element> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const dictionary = getDictionary(locale);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6">
      <section className="max-w-2xl space-y-6">
        <p className="text-sm font-medium text-text-muted">{dictionary.tagline}</p>
        <h1 className="text-4xl font-semibold tracking-tight text-primary sm:text-5xl">
          {dictionary.home.title}
        </h1>
        <p className="text-lg leading-relaxed text-text">{dictionary.home.intro}</p>
        <p className="rounded-md border border-border bg-surface p-4 text-text-muted">
          {dictionary.home.foundationNote}
        </p>
      </section>
    </main>
  );
}
