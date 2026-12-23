import AgentLoginContent from "@/components/auth/AgentLoginContent";
import type { Locale, LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";

export default async function AgentLoginPage({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home"]);

  return <AgentLoginContent t={t.home} locale={locale as Locale} />;
}
