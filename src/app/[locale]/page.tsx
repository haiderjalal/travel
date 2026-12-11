import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { FeatureGrid } from "@/components/home/FeatureGrid";
import { HeroSection } from "@/components/home/HeroSection";
import { JournalPreview } from "@/components/home/JournalPreview";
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
    <main className="flex w-full flex-1 flex-col">
      <HeroSection dictionary={dictionary} />
      <FeatureGrid dictionary={dictionary} />
      <JournalPreview dictionary={dictionary} />
    </main>
  );
}
