import { TrackImpressions } from "@/components/tracking/TrackListing";
import type { HomeDict } from "@/types/dictionary";
import type { Listing } from "@/types/listing";
import SectionWrapper from "../layout/SectionWrapper";
import ListingCard from "../ui/ListingCard";
import SectionHeading from "../ui/SectionHeading";

type ExclusiveCarouselProps = {
  t: HomeDict;
  listings: Listing[];
};

const ExclusiveCarousel = ({ t, listings }: ExclusiveCarouselProps) => {
  if (listings.length === 0) return null;

  return (
    <SectionWrapper>
      <TrackImpressions listingIds={listings.map((l) => l.id)} />
      <section className="py-15 bg-white overflow-hidden">
        <SectionHeading
          title={
            <>
              <span className="font-bold">{t.exclusives.heading.bold}</span>{" "}
              <span className="font-light">{t.exclusives.heading.light}</span>
            </>
          }
          align="left"
        />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {listings.map((listing) => (
            <ListingCard key={listing.id} listing={listing} badge="/icons/category/box-axis.svg" />
          ))}
        </div>
      </section>
    </SectionWrapper>
  );
};

export default ExclusiveCarousel;
