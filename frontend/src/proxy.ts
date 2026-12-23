import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { defaultLocale, liveLocales, locales } from "@/i18n/config";

export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip internal paths and assets
  if (pathname.startsWith("/_next") || pathname.startsWith("/api") || pathname.includes(".")) {
    return NextResponse.next();
  }

  // clone() keeps the query string (e.g. a password-reset ?token=).
  const url = request.nextUrl.clone();
  const locale = locales.find((value) => pathname === `/${value}` || pathname.startsWith(`/${value}/`));

  // 1. No language in the address (/about): show the default language's page.
  if (!locale) {
    url.pathname = `/${defaultLocale}${pathname}`;
    return NextResponse.rewrite(url);
  }

  // 2. Another live language (/ar/about): its own page.
  if (locale !== defaultLocale && liveLocales.includes(locale)) return NextResponse.next();

  // 3. The default language written out (/en/about), or a language that is not live yet: the plain address.
  // The first never changes; the second is temporary, so browsers and search engines keep asking.
  url.pathname = pathname.slice(locale.length + 1) || "/";
  return NextResponse.redirect(url, locale === defaultLocale ? 308 : 307);
}

export const config = {
  matcher: ["/((?!_next).*)"],
};
