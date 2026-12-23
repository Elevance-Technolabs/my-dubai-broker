import FullArticleContent from "@/components/views/FullArticleContent";
import type { Locale, LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { pageMetadata } from "@/lib/seo";

export const generateMetadata = pageMetadata("/article/dubai-property-market-report-2026");

export default async function ArticleReportPage({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home", "blog", "blogArticle"]);

  return <FullArticleContent t={t} locale={locale as Locale} />;
}
