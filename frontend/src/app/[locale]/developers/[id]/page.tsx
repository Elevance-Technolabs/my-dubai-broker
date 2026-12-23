import DeveloperContent from "@/components/developer/DeveloperContent";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";

export default async function DeveloperPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  const t = await getDictionary(locale, ["home", "developer", "search"]);

  return <DeveloperContent t={t} locale={locale as Locale} developerId={id} />;
}
