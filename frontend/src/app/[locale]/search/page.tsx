import SearchContent from "@/components/search/SearchContent";
import type { Locale, LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { pageMetadata } from "@/lib/seo";

export const generateMetadata = pageMetadata("/search");

export default async function SearchPage({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home", "search"]);

  return <SearchContent t={t} locale={locale as Locale} />;
}
