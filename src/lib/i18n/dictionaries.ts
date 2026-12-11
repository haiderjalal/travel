import type { Locale } from "@/lib/i18n/locales";

/** Every key must exist in every locale; the type enforces this at compile time. */
export interface Dictionary {
  siteName: string;
  tagline: string;
  nav: {
    home: string;
    destinations: string;
    journal: string;
    community: string;
  };
  skipToContent: string;
  menuLabel: string;
  languageSwitch: { label: string; target: string };
  theme: { label: string; light: string; dark: string };
  home: {
    title: string;
    intro: string;
    foundationNote: string;
  };
  notFound: { title: string; body: string; backHome: string };
  error: { title: string; body: string; retry: string };
  loading: string;
  footer: { note: string };
}

const en: Dictionary = {
  siteName: "SafarNama",
  tagline: "Discover Pakistan, plan safer journeys, keep your travel stories",
  nav: {
    home: "Home",
    destinations: "Destinations",
    journal: "Travel journal",
    community: "Community",
  },
  skipToContent: "Skip to main content",
  menuLabel: "Menu",
  languageSwitch: { label: "Switch language", target: "اردو" },
  theme: { label: "Colour theme", light: "Light", dark: "Dark" },
  home: {
    title: "Discover Pakistan",
    intro:
      "SafarNama helps you discover Pakistan, plan safer journeys and share your travel journal.",
    foundationNote:
      "The platform is still being built. Destinations, weather, routes and the travel journal arrive in later milestones.",
  },
  notFound: {
    title: "Page not found",
    body: "The page you are looking for does not exist or has moved.",
    backHome: "Back to home",
  },
  error: {
    title: "Something went wrong",
    body: "This page could not be loaded. Please try again.",
    retry: "Try again",
  },
  loading: "Loading",
  footer: {
    note: "Travel information is advisory and may be out of date. Check official sources before you travel.",
  },
};

const ur: Dictionary = {
  siteName: "سفرنامہ",
  tagline: "پاکستان دریافت کریں، سفر کی منصوبہ بندی کریں، اپنی سفری یادیں محفوظ کریں",
  nav: {
    home: "ہوم",
    destinations: "مقامات",
    journal: "سفر کی ڈائری",
    community: "کمیونٹی",
  },
  skipToContent: "مرکزی مواد پر جائیں",
  menuLabel: "مینو",
  languageSwitch: { label: "زبان تبدیل کریں", target: "English" },
  theme: { label: "رنگ کا انداز", light: "روشن", dark: "تاریک" },
  home: {
    title: "پاکستان دریافت کریں",
    intro:
      "سفرنامہ آپ کو پاکستان کے مقامات دریافت کرنے، محفوظ سفر کی منصوبہ بندی کرنے اور اپنی سفری ڈائری شیئر کرنے میں مدد دیتا ہے۔",
    foundationNote:
      "یہ پلیٹ فارم ابھی تعمیر کے مرحلے میں ہے۔ مقامات، موسم، راستے اور سفر کی ڈائری بعد کے مراحل میں شامل ہوں گے۔",
  },
  notFound: {
    title: "صفحہ نہیں ملا",
    body: "جو صفحہ آپ تلاش کر رہے ہیں وہ موجود نہیں ہے یا منتقل ہو چکا ہے۔",
    backHome: "ہوم پر واپس جائیں",
  },
  error: {
    title: "کچھ غلط ہو گیا",
    body: "یہ صفحہ لوڈ نہیں ہو سکا۔ براہ کرم دوبارہ کوشش کریں۔",
    retry: "دوبارہ کوشش کریں",
  },
  loading: "لوڈ ہو رہا ہے",
  footer: {
    note: "سفری معلومات صرف رہنمائی کے لیے ہیں اور پرانی ہو سکتی ہیں۔ سفر سے پہلے سرکاری ذرائع سے تصدیق کریں۔",
  },
};

const DICTIONARIES: Readonly<Record<Locale, Dictionary>> = { en, ur };

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}
