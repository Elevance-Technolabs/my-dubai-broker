import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import TrustedJourneysView from "@/components/views/TrustedJourneysView";
import type { LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { pageMetadata } from "@/lib/seo";

export const generateMetadata = pageMetadata("/trusted-journeys");

export default async function TrustedJourneysPage({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  const dict = await getDictionary(locale, ["trustedJourneys", "home"]);

  return (
    <>
      <Navbar
        t={dict.home}
        locale={locale}
        wrapperClassName="bg-white shadow-lg py-4"
        textClassName="text-black"
        sellWithUsClassName="text-black"
        loginBtnClasses="text-black border-slate-200"
      />
      <main>
        <TrustedJourneysView dict={dict.trustedJourneys} />
      </main>
      <Footer t={dict.home} />
    </>
  );
}
