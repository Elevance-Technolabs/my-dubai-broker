export const locales = ["en", "ar"] as const;
export type Locale = (typeof locales)[number];
export type LocaleParams = { locale: Locale };

export const defaultLocale: Locale = "en";

/** The languages visitors and search engines can open. Arabic is ready in the code: add "ar" here to switch it on. */
export const liveLocales: readonly Locale[] = ["en"];

export const rtlLocales: Locale[] = ["ar"];

/** The address of a page in a language. English carries no language prefix (see proxy.ts). */
export const localePath = (locale: Locale, path: string) =>
  locale === defaultLocale ? path : `/${locale}${path === "/" ? "" : path}`;
