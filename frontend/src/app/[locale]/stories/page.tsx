import StoriesContent from "@/components/stories/StoriesContent";
import type { Locale, LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { pageMetadata } from "@/lib/seo";

export const generateMetadata = pageMetadata("/stories");

export default async function StoriesPage({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home", "stories"]);

  return <StoriesContent t={t} locale={locale as Locale} />;
}
