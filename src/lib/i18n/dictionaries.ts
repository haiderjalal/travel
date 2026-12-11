import type { Locale } from "@/lib/i18n/locales";
import type { RouteLimitation } from "@/lib/routing/routeDisplay";

export const FEATURE_KEYS = [
  "explore",
  "weather",
  "routes",
  "journal",
  "activities",
  "partners",
] as const;

export type FeatureKey = (typeof FEATURE_KEYS)[number];

interface TitledText {
  title: string;
  body: string;
}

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
    features: {
      heading: string;
      comingSoon: string;
      items: Record<FeatureKey, TitledText>;
    };
    journalPreview: {
      heading: string;
      body: string;
      demoNote: string;
      stopLabel: string;
      mapLabel: string;
    };
  };
  notFound: { title: string; body: string; backHome: string };
  error: { title: string; body: string; retry: string };
  loading: string;
  footer: { note: string };
  destinations: {
    heading: string;
    intro: string;
    searchLabel: string;
    searchButton: string;
    resultsLabel: string;
    empty: string;
    pagination: string;
    previous: string;
    next: string;
    pageStatus: string;
  };
  destinationDetail: {
    backToList: string;
    regionLabel: string;
    tagsLabel: string;
    attractionsHeading: string;
    verified: string;
    unverified: string;
    phone: string;
    website: string;
    noAttractions: string;
    photosHeading: string;
    licence: string;
    attribution: string;
  };
  routeLimitations: Record<RouteLimitation, string>;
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
    features: {
      heading: "What SafarNama will help you do",
      comingSoon: "Coming soon",
      items: {
        explore: {
          title: "Explore destinations",
          body: "Browse Pakistan's destinations, attractions and the services around them.",
        },
        weather: {
          title: "Weather and advisories",
          body: "Forecasts shown with their source and time. They are guidance, not guarantees.",
        },
        routes: {
          title: "Road route planner",
          body: "Compare shortest and fastest road options, with distance, duration and limitations.",
        },
        journal: {
          title: "Travel journal",
          body: "Record trips with dated entries, photos and an ordered route on the map.",
        },
        activities: {
          title: "Activities",
          body: "Create and join local activities with clear capacity and organiser details.",
        },
        partners: {
          title: "Travel partners",
          body: "Find compatible travellers with your consent, privacy controls and blocking.",
        },
      },
    },
    journalPreview: {
      heading: "Travel journal preview",
      body: "You choose whether each trip is private, unlisted or public. Shared trips show their photos, stories and route.",
      demoNote: "Sample route for illustration only. It is not a real trip.",
      stopLabel: "Stop",
      mapLabel: "Sample route map with four numbered stops",
    },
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
  destinations: {
    heading: "Destinations",
    intro: "Browse published places in Pakistan.",
    searchLabel: "Search destinations",
    searchButton: "Search",
    resultsLabel: "Destinations",
    empty: "No destinations match your search.",
    pagination: "Pages of destinations",
    previous: "Previous page",
    next: "Next page",
    pageStatus: "Page {page} of {pages}",
  },
  destinationDetail: {
    backToList: "Back to destinations",
    regionLabel: "Region",
    tagsLabel: "Tags",
    attractionsHeading: "Attractions",
    verified: "Verified",
    unverified: "Not yet verified by our team",
    phone: "Phone",
    website: "Website",
    noAttractions: "No attractions have been added yet.",
    photosHeading: "Photos",
    licence: "Licence",
    attribution: "Credit",
  },
  routeLimitations: {
    "no-live-traffic": "Times do not include live traffic, closures or delays.",
    "estimate-only": "This is an estimate, not a guaranteed travel time.",
    "road-conditions-not-checked":
      "Road conditions, weather and safety are not checked. Check locally before you travel.",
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
    features: {
      heading: "سفرنامہ آپ کے لیے کیا کرے گا",
      comingSoon: "جلد آ رہا ہے",
      items: {
        explore: {
          title: "مقامات دریافت کریں",
          body: "پاکستان کے مقامات، دیکھنے کی جگہیں اور ان کے آس پاس کی سہولیات دیکھیں۔",
        },
        weather: {
          title: "موسم اور رہنمائی",
          body: "موسم کی پیش گوئی ماخذ اور وقت کے ساتھ دکھائی جائے گی۔ یہ ضمانت نہیں، رہنمائی ہے۔",
        },
        routes: {
          title: "سڑک کے راستے کا منصوبہ",
          body: "مختصر اور تیز ترین سڑک کے راستوں کا موازنہ، فاصلے، وقت اور حدود کے ساتھ۔",
        },
        journal: {
          title: "سفر کی ڈائری",
          body: "تاریخ وار اندراجات، تصاویر اور نقشے پر ترتیب وار راستے کے ساتھ سفر محفوظ کریں۔",
        },
        activities: {
          title: "سرگرمیاں",
          body: "مقامی سرگرمیاں بنائیں اور ان میں شامل ہوں، واضح گنجائش اور منتظم کی تفصیلات کے ساتھ۔",
        },
        partners: {
          title: "سفری ساتھی",
          body: "رضامندی، رازداری کے کنٹرول اور بلاک کی سہولت کے ساتھ ہم سفر تلاش کریں۔",
        },
      },
    },
    journalPreview: {
      heading: "سفر کی ڈائری کا نمونہ",
      body: "آپ طے کرتے ہیں کہ ہر سفر نجی، غیر فہرست شدہ یا عام ہو۔ مشترکہ سفر اپنی تصاویر، کہانیوں اور راستے کے ساتھ دکھائی دیتا ہے۔",
      demoNote: "یہ صرف وضاحت کے لیے نمونہ راستہ ہے، حقیقی سفر نہیں۔",
      stopLabel: "پڑاؤ",
      mapLabel: "چار نمبر والے پڑاؤ کے ساتھ نمونہ راستہ",
    },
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
  destinations: {
    heading: "مقامات",
    intro: "پاکستان کے شائع شدہ مقامات دیکھیں۔",
    searchLabel: "مقامات تلاش کریں",
    searchButton: "تلاش",
    resultsLabel: "مقامات",
    empty: "آپ کی تلاش سے کوئی مقام مطابقت نہیں رکھتا۔",
    pagination: "مقامات کے صفحات",
    previous: "پچھلا صفحہ",
    next: "اگلا صفحہ",
    pageStatus: "صفحہ {page} از {pages}",
  },
  destinationDetail: {
    backToList: "مقامات کی فہرست پر واپس",
    regionLabel: "علاقہ",
    tagsLabel: "ٹیگز",
    attractionsHeading: "دیکھنے کی جگہیں",
    verified: "تصدیق شدہ",
    unverified: "ہماری ٹیم نے ابھی تصدیق نہیں کی",
    phone: "فون",
    website: "ویب سائٹ",
    noAttractions: "ابھی تک کوئی دیکھنے کی جگہ شامل نہیں کی گئی۔",
    photosHeading: "تصاویر",
    licence: "لائسنس",
    attribution: "کریڈٹ",
  },
  routeLimitations: {
    "no-live-traffic": "اس تخمینے میں ٹریفک، بندش یا رکاوٹ کی لائیو معلومات شامل نہیں ہیں۔",
    "estimate-only": "یہ صرف ایک تخمینہ ہے، سفر کے وقت کی ضمانت نہیں۔",
    "road-conditions-not-checked":
      "سڑک کی حالت، موسم اور حفاظت کی جانچ نہیں کی گئی۔ سفر سے پہلے مقامی طور پر معلومات حاصل کریں۔",
  },
};

const DICTIONARIES: Readonly<Record<Locale, Dictionary>> = { en, ur };

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}
