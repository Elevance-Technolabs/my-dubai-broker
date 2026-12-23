import TermsPage from "@/components/legal/TermsPage";
import type { LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { pageMetadata } from "@/lib/seo";

export const generateMetadata = pageMetadata("/business-terms");

export default async function Page({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home", "businessTerms"]);

  return (
    <TermsPage
      home={t.home}
      locale={locale}
      text={t.businessTerms}
      hero={{
        backgroundImage:
          "https://images.unsplash.com/photo-1451187580459-43490279c0fa?q=80&w=1920&auto=format&fit=crop",
        imageAlt: "Business Terms",
      }}
    />
  );
}
