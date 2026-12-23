import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Toaster } from "sonner";
import { SITE_URL } from "@/core/env";
import { type Locale, locales, rtlLocales } from "@/i18n/config";
import { SITE_NAME } from "@/lib/seo";
import { canela, satoshi } from "../fonts";
import "../globals.css";

/** Pages set their own title and description with lib/seo.ts. */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  applicationName: SITE_NAME,
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

const isLocale = (value: string): value is Locale => (locales as readonly string[]).includes(value);

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <html lang={locale}>
      <body className={`${canela.variable} ${satoshi.variable} antialiased`}>
        <Toaster position="top-right" visibleToasts={2} richColors />
        <div lang={locale} dir={rtlLocales.includes(locale) ? "rtl" : "ltr"}>
          {children}
        </div>
      </body>
    </html>
  );
}
