import type { Metadata } from "next";
import { SITE_URL } from "@/core/env";
import { defaultLocale, type Locale, locales } from "@/i18n/config";
import seoAr from "@/i18n/locales/ar/seo.json";
import seoEn from "@/i18n/locales/en/seo.json";

export const SITE_NAME = "My Dubai Broker";
const DESCRIPTION_LIMIT = 160;

const TEXTS: Record<Locale, typeof seoEn> = { en: seoEn, ar: seoAr };

/** The public pages: every key of seo.json is a page's path. */
export type PagePath = keyof typeof seoEn;
export const PUBLIC_PATHS = Object.keys(seoEn) as PagePath[];

/** The public address of a page. English has no language prefix (see proxy.ts). */
export const pageUrl = (locale: Locale, path: string) => {
  const suffix = path === "/" ? "" : path;
  return `${SITE_URL}${locale === defaultLocale ? "" : `/${locale}`}${suffix}`;
};

/** The same page in every language, for search engines. */
export const languageUrls = (path: string) =>
  Object.fromEntries(locales.map((locale) => [locale, pageUrl(locale, path)]));

const shorten = (text: string) => {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= DESCRIPTION_LIMIT ? clean : `${clean.slice(0, DESCRIPTION_LIMIT - 1).trimEnd()}…`;
};

type PageInfo = { locale: Locale; path: string; title: string; description: string; image?: string };

/** Title, description, canonical address and share preview of one page. */
export const buildMetadata = ({ locale, path, title, description, image }: PageInfo): Metadata => {
  const url = pageUrl(locale, path);
  const summary = shorten(description);
  return {
    title,
    description: summary,
    alternates: { canonical: url, languages: languageUrls(path) },
    openGraph: { type: "website", siteName: SITE_NAME, url, title, description: summary, images: image ? [image] : [] },
    twitter: { card: image ? "summary_large_image" : "summary", title, description: summary },
  };
};

export const pageText = (locale: Locale, path: PagePath) => TEXTS[locale][path];

/** `export const generateMetadata = pageMetadata("/about")` for a page with fixed texts. */
export const pageMetadata =
  (path: PagePath) =>
  async ({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> => {
    const locale = (await params).locale as Locale;
    return buildMetadata({ locale, path, ...pageText(locale, path) });
  };

/** For pages that must stay out of search results (sign-in, panel, invitations). */
export const privateMetadata = (title: string): Metadata => ({ title, robots: { index: false, follow: false } });
