import SupportContent from "@/components/support/SupportContent";
import type { Locale, LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { pageMetadata } from "@/lib/seo";

export const generateMetadata = pageMetadata("/support");

export default async function SupportPage({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home", "support"]);

  return <SupportContent t={t} locale={locale as Locale} />;
}
