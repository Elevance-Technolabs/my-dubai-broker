import BuyingStandardsPage from "@/components/legal/BuyingStandardsPage";
import type { LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { pageMetadata } from "@/lib/seo";

export const generateMetadata = pageMetadata("/buying-standards");

export default async function Page({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home", "buyingStandards"]);

  return <BuyingStandardsPage home={t.home} locale={locale} text={t.buyingStandards} />;
}
