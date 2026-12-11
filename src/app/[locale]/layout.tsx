import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ThemeScript } from "@/components/layout/ThemeScript";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { LOCALE_DIRECTION, LOCALES, isLocale } from "@/lib/i18n/locales";

import "../globals.css";

interface LocaleLayoutProps {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}

export function generateStaticParams(): { locale: string }[] {
  return LOCALES.map((locale) => ({ locale }));
}

export const metadata: Metadata = {
  title: {
    default: "SafarNama",
    template: "%s | SafarNama",
  },
  description:
    "SafarNama is a Pakistan-first travel discovery, planning and journal platform.",
};

/**
 * Root layout for every locale. Sets `lang` and `dir` on the document so screen
 * readers and layout (including RTL for Urdu) follow the visitor's language.
 */
export default async function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps): Promise<React.JSX.Element> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }

  const dictionary = getDictionary(locale);

  return (
    <html lang={locale} dir={LOCALE_DIRECTION[locale]}>
      <head>
        <ThemeScript />
      </head>
      <body className="flex min-h-screen flex-col bg-background text-text antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
          {dictionary.skipToContent}
        </a>
        <SiteHeader locale={locale} dictionary={dictionary} />
        <div id="main-content" tabIndex={-1} className="flex flex-1 flex-col">
          {children}
        </div>
        <SiteFooter dictionary={dictionary} />
      </body>
    </html>
  );
}
