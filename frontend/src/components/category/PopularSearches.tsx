import Link from "next/link";
import { type CategorySlug, ideaPath } from "@/data/categories";
import { POPULAR_SEARCHES_DATA } from "@/data/category-data";
import type { CategoryDict } from "@/types/dictionary";
import SectionHeading from "../ui/SectionHeading";

type PopularSearchesProps = {
  category: CategorySlug & keyof typeof POPULAR_SEARCHES_DATA;
  t: CategoryDict;
};

const PopularSearches = ({ category, t }: PopularSearchesProps) => {
  const data = POPULAR_SEARCHES_DATA[category];

  return (
    <section className="py-12 bg-white">
      <div className="mb-12">
        <SectionHeading
          title={<span className="text-3xl font-serif text-black">{t.popularSearches.title}</span>}
          align="left"
          noDivider
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-8">
        {data.items.map((item) => (
          <Link
            key={item.id}
            href={ideaPath(category, item.title, `/${category}/listings`)}
            className="flex items-center space-x-6 group"
          >
            {/* Thumbnail */}
            <div className="w-32 h-20 shrink-0 overflow-hidden rounded-sm">
              <img
                loading="lazy"
                decoding="async"
                src={item.image}
                alt={`${item.title} yacht`}
                className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110"
              />
            </div>

            {/* Text info */}
            <div className="grow border-b border-gray-100 pb-4 h-full flex flex-col justify-center">
              <h3 className="text-lg font-sans font-medium text-gray-900 group-hover:text-gold transition-colors">
                {item.title}
              </h3>
              <p className="text-[10px] tracking-widest text-gray-400 mt-1 uppercase">{t.common.listings}</p>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};

export default PopularSearches;
