import PrivacyPage from "@/components/legal/PrivacyPage";
import type { LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { pageMetadata } from "@/lib/seo";

export const generateMetadata = pageMetadata("/privacy");

export default async function Page({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home", "privacy"]);

  return <PrivacyPage home={t.home} locale={locale} text={t.privacy} />;
}
