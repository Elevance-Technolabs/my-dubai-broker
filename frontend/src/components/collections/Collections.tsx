import Link from "next/link";
import { type CategorySlug, categoryOf } from "@/data/categories";
import { listingService } from "@/services/listing.service";
import type { HomeDict } from "@/types/dictionary";
import CollectionCard from "../ui/CollectionCard";
import SectionHeading from "../ui/SectionHeading";

const COLLECTIONS: { category: CategorySlug; image: string }[] = [
  { category: "real-estate", image: "/images/hero/img1.jpg" },
  { category: "cars", image: "/images/collections/car.jpg" },
  {
    category: "yachts",
    image: "https://images.unsplash.com/photo-1569263979104-865ab7cd8d13?q=80&w=1600&auto=format&fit=crop",
  },
  {
    category: "private-jets",
    image: "https://images.unsplash.com/photo-1540962351504-03099e0a754b?q=80&w=1600&auto=format&fit=crop",
  },
];

/** How many listings each category has right now; undefined when it could not be read. */
const countListings = async (slug: CategorySlug) => {
  const { data } = await listingService.getPublicListings({ ...categoryOf(slug)?.filter, limit: 1 });
  return data?.pagination.total;
};

type CollectionsProps = {
  t: HomeDict;
};

const Collections = async ({ t }: CollectionsProps) => {
  const counts = await Promise.all(COLLECTIONS.map(({ category }) => countListings(category)));

  return (
    <div className="py-15">
      <SectionHeading
        title={
          <>
            <span className="font-semibold">{t.collections.heading.bold}</span>{" "}
            <span className="font-light">{t.collections.heading.light}</span>
          </>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 justify-items-center">
        {COLLECTIONS.map((item, index) => {
          const count = counts[index];
          const countText = count === 1 ? t.collections.countOne : t.collections.count;
          return (
            // block + w-full: the card's photo (Next.js Image, fill) has no width of
            // its own, so the link must take the whole grid cell.
            <Link href={`/${item.category}`} key={item.category} className="block w-full">
              <CollectionCard
                image={item.image}
                title={t.collections.items[index]?.title}
                subtitle={count ? countText.replace("{{count}}", String(count)) : ""}
                className="h-[400px] w-full mx-auto"
              />
            </Link>
          );
        })}
      </div>
    </div>
  );
};

export default Collections;
