import TermsPage from "@/components/legal/TermsPage";
import type { LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { pageMetadata } from "@/lib/seo";

export const generateMetadata = pageMetadata("/terms");

export default async function Page({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const t = await getDictionary(locale, ["home", "terms"]);

  return (
    <TermsPage
      home={t.home}
      locale={locale}
      text={t.terms}
      hero={{
        backgroundImage: "https://images.unsplash.com/photo-1544717297-fa154daaf02f?q=80&w=1920&auto=format&fit=crop",
        imageAlt: "Terms of Use",
      }}
    />
  );
}
