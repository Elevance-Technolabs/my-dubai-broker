import BrandVisibilityView from "@/components/views/BrandVisibilityView";
import type { Locale, LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { pageMetadata } from "@/lib/seo";

export const generateMetadata = pageMetadata("/brand-visibility");

export default async function BrandVisibilityPage({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home", "brandVisibility"]);

  return <BrandVisibilityView t={t} locale={locale as Locale} />;
}
