import ViewContent from "@/components/views/ViewContent";
import type { Locale, LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { pageMetadata } from "@/lib/seo";

export const generateMetadata = pageMetadata("/the-view");

export default async function ViewPage({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home", "blog"]);

  return <ViewContent t={t} locale={locale as Locale} />;
}
