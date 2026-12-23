import type { Metadata } from "next";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import ListingView from "@/components/listing-view/ListingView";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { categoryForPath } from "@/lib/categoryPages";
import { buildMetadata, PUBLIC_PATHS, pageText } from "@/lib/seo";
import { listingService } from "@/services/listing.service";
import type { Listing } from "@/types/listing";

type Props = {
  params: Promise<{
    locale: string;
    type: string;
  }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, type } = await params;
  // Other spellings of a category (e.g. automotive) show the real estate or default texts.
  const path = PUBLIC_PATHS.find((page) => page === `/all-listings/${type}`) ?? "/all-listings/realEstate";
  return buildMetadata({ locale: locale as Locale, path, ...pageText(locale as Locale, path) });
}

export default async function ListingDetailsPage({ params }: Props) {
  const { locale, type } = await params;
  const t = await getDictionary(locale, ["home"]);

  const getTitle = (type: string) => {
    switch (type) {
      case "real-estate":
        return "Luxury Real Estate in Dubai";
      case "cars":
      case "automotive":
        return "Automotive Collection";
      case "yachts":
        return "Yacht Collection";
      case "jets":
        return "Jet Collection";
      default:
        return "Luxury Collections";
    }
  };

  // SSR: approved listings are fetched server-side for SEO and fast first paint.
  const response = await listingService.getPublicListings({
    categoryType: categoryForPath(type),
    limit: 13,
  });
  const listings: Listing[] = response.success && response.data ? response.data.listings : [];
  const loadError = !response.success ? response.error : null;

  return (
    <main>
      <Navbar
        t={t.home}
        locale={locale as Locale}
        textClassName="text-black"
        wrapperClassName="shadow-md"
        loginBtnClasses="text-black border-slate-200"
        sellWithUsClassName="text-black"
      />

      {loadError && (
        <div className="page-container pt-32">
          <p className="text-sm text-red-500 font-light bg-red-50 border border-red-100 px-4 py-3">
            We couldn&apos;t load these listings right now. Please refresh the page.
          </p>
        </div>
      )}

      <ListingView title={getTitle(type)} listings={listings} />

      <Footer t={t.home} />
    </main>
  );
}
