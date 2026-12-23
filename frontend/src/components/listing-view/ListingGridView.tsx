import type { Listing } from "@/types/listing";
import ListingCard from "../ui/ListingCard";

interface ListingGridViewProps {
  listings: Listing[];
}

const ListingGridView = ({ listings }: ListingGridViewProps) => (
  <div className="space-y-20">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-x-8 gap-y-12">
      {listings.map((listing) => (
        <ListingCard key={listing.id} listing={listing} />
      ))}
    </div>

    {/* Most Viewed Section */}
    {listings.length > 4 && (
      <section className="space-y-8">
        <div>
          <h2 className="text-3xl font-bold font-satoshi mb-2">Most Viewed</h2>
          <p className="text-sm text-slate-400 font-sans">Properties Near By Your Locality</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {listings.slice(0, 4).map((listing) => (
            <ListingCard key={`mv-${listing.id}`} listing={listing} />
          ))}
        </div>
      </section>
    )}
  </div>
);

export default ListingGridView;
