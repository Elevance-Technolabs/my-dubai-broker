import FAQContent from "@/components/faq/FAQContent";
import JsonLd from "@/components/seo/JsonLd";
import type { Locale, LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { pageMetadata } from "@/lib/seo";
import { faqData } from "@/lib/structuredData";

export const generateMetadata = pageMetadata("/faq");

export default async function FAQPage({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home", "faq"]);

  return (
    <>
      <JsonLd data={faqData(t.faq.sections.flatMap((section) => section.questions ?? []))} />
      <FAQContent t={t} locale={locale as Locale} />
    </>
  );
}
