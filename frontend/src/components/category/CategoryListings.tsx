import Link from "next/link";
import { TrackImpressions } from "@/components/tracking/TrackListing";
import { allListingsPath, type Category } from "@/data/categories";
import type { Listing } from "@/types/listing";
import ListingCard from "../ui/ListingCard";
import SectionHeading from "../ui/SectionHeading";

type CategoryListingsProps = {
  listings: Listing[];
  category: Category;
};

const CategoryListings = ({ listings, category }: CategoryListingsProps) => (
  <div className="py-15">
    <TrackImpressions listingIds={listings.map((l) => l.id)} />
    <div className="mb-10">
      <SectionHeading
        title={
          <>
            <span className="font-semibold text-3xl">Latest</span> <span className="font-light text-3xl">Listings</span>
          </>
        }
        align="left"
        bottomSubtitle="Approved listings available now"
      />
    </div>

    {listings.length === 0 ? (
      <p className="text-[#8E8E8E] font-sans text-sm">No listings available in this category yet.</p>
    ) : (
      <>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {listings.map((listing, i) => (
            <ListingCard key={listing.id} listing={listing} priority={i < 4} />
          ))}
        </div>

        <div className="mt-10">
          <Link
            href={allListingsPath(category)}
            className="inline-block text-[#1A1A1A] font-sans text-xs border-b border-[#1A1A1A] pb-0.5 hover:text-gold hover:border-gold transition-colors duration-300"
          >
            View all {category.name}
          </Link>
        </div>
      </>
    )}
  </div>
);

export default CategoryListings;
