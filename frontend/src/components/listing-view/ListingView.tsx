import { TrackImpressions } from "@/components/tracking/TrackListing";
import type { Category } from "@/data/categories";
import type { Locale } from "@/i18n/config";
import type { Crumb } from "@/lib/structuredData";
import type { Listing } from "@/types/listing";
import SectionWrapper from "../layout/SectionWrapper";
import Breadcrumb from "../ui/Breadcrumb";
import ListingFilters from "./ListingFilters";
import ListingGridView from "./ListingGridView";
import MainListingCard from "./MainListingCard";

interface ListingViewProps {
  title: string;
  intro?: string;
  steps: Crumb[];
  locale: Locale;
  category: Category;
  listings: Listing[];
  /** Shown when there are no listings. */
  alternatives: Listing[];
  /** What follows the listings (the page links). */
  children: React.ReactNode;
}

const ListingView = ({ title, intro, steps, locale, category, listings, alternatives, children }: ListingViewProps) => {
  const isEmpty = listings.length === 0;
  const [featured, ...rest] = isEmpty ? alternatives : listings;

  return (
    <>
      <SectionWrapper>
        <div className="pt-30 pb-8 bg-white">
          <Breadcrumb steps={steps} locale={locale} className="mb-8" />
          <h1 className="text-4xl font-medium font-canela text-[#1A1A1A]">{title}</h1>
          {intro && <p className="mt-4 max-w-3xl text-sm text-slate-500 font-sans leading-relaxed">{intro}</p>}
        </div>
        <ListingFilters category={{ slug: category.slug, searchPlaceholder: category.searchPlaceholder }} />
      </SectionWrapper>
      <SectionWrapper bg="bg-bg-light">
        <TrackImpressions listingIds={(isEmpty ? alternatives : listings).map((l) => l.id)} />
        {isEmpty && (
          <p className="py-20 text-center text-slate-500 font-sans text-sm">
            No approved listings available here yet.
            {featured && ` Here is what else we have in ${category.name}.`}
          </p>
        )}
        {featured && <MainListingCard listing={featured} />}
        {rest.length > 0 && <ListingGridView listings={rest} />}
        {children}
      </SectionWrapper>
    </>
  );
};

export default ListingView;
