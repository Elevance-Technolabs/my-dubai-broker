import type { Metadata } from "next";
import { SITE_URL } from "@/core/env";
import { type Locale, liveLocales, localePath } from "@/i18n/config";
import seoAr from "@/i18n/locales/ar/seo.json";
import seoEn from "@/i18n/locales/en/seo.json";

export const SITE_NAME = "My Dubai Broker";
export const TITLE_TEMPLATE = `%s - ${SITE_NAME}`;
const TITLE_LIMIT = 60;
const DESCRIPTION_LIMIT = 160;

const TEXTS: Record<Locale, typeof seoEn> = { en: seoEn, ar: seoAr };
const OG_LOCALES: Record<Locale, string> = { en: "en_AE", ar: "ar_AE" };
const SHARE_IMAGE = { url: "/images/share.jpg", width: 1200, height: 630, alt: `${SITE_NAME}, luxury marketplace` };

/** The public pages with fixed texts: every key of seo.json is a page's path. */
export type PagePath = keyof typeof seoEn;
export const PUBLIC_PATHS = Object.keys(seoEn) as PagePath[];

/** Pages people can open but search engines should not list: they hold no lasting content of their own. */
const UNLISTED_PATHS: readonly PagePath[] = ["/search", "/select-category", "/stories"];
export const LISTED_PATHS = PUBLIC_PATHS.filter((path) => !UNLISTED_PATHS.includes(path));

const UNLISTED = { index: false, follow: true };

/** The full public address of a page. */
export const pageUrl = (locale: Locale, path: string) => `${SITE_URL}${localePath(locale, path)}`.replace(/\/$/, "");

/** The same page in every live language, for search engines; nothing while there is only one. */
export const languageUrls = (path: string) =>
  liveLocales.length > 1 ? Object.fromEntries(liveLocales.map((locale) => [locale, pageUrl(locale, path)])) : undefined;

/** Cut at a word, never in the middle of one. */
const shorten = (text: string) => {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= DESCRIPTION_LIMIT) return clean;
  const cut = clean.slice(0, DESCRIPTION_LIMIT - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,.;:-]+$/, "")}…`;
};

/** The site's name follows the title unless it is already there or would push the title out of the results. */
const fullTitle = (title: string) => {
  const withName = TITLE_TEMPLATE.replace("%s", title);
  return title.includes(SITE_NAME) || withName.length > TITLE_LIMIT ? title : withName;
};

type PageInfo = {
  locale: Locale;
  path: string;
  title: string;
  description: string;
  image?: { url: string; alt: string };
  type?: "website" | "article";
  /** false: open to visitors, left out of search results. */
  listed?: boolean;
};

/** Title, description, canonical address and share preview of one page. */
export const buildMetadata = ({
  locale,
  path,
  title,
  description,
  image,
  type = "website",
  listed = true,
}: PageInfo): Metadata => {
  const url = pageUrl(locale, path);
  const summary = shorten(description);
  const images = [image ?? SHARE_IMAGE];
  return {
    title: { absolute: fullTitle(title) },
    description: summary,
    alternates: { canonical: url, languages: languageUrls(path) },
    openGraph: { type, siteName: SITE_NAME, locale: OG_LOCALES[locale], url, title, description: summary, images },
    twitter: { card: "summary_large_image", title, description: summary, images },
    ...(!listed && { robots: UNLISTED }),
  };
};

export const pageText = (locale: Locale, path: PagePath) => TEXTS[locale][path];

/** `export const generateMetadata = pageMetadata("/about")` for a page with fixed texts. */
export const pageMetadata =
  (path: PagePath, type?: PageInfo["type"]) =>
  async ({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> => {
    const locale = (await params).locale as Locale;
    return buildMetadata({ locale, path, type, listed: LISTED_PATHS.includes(path), ...pageText(locale, path) });
  };

/** For pages that must stay out of search results (sign-in, panel, invitations). */
export const privateMetadata = (title: string): Metadata => ({ title, robots: { index: false, follow: false } });
