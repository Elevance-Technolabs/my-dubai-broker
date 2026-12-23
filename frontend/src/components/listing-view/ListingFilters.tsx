"use client";

import { ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import type { Category, CategorySlug } from "@/data/categories";
import FilterModal from "./FilterModal";

const PROPERTY_FILTERS = ["Type", "Price", "Beds", "Amenities", "Lifestyle"];

/** The quick filters that make sense for each category. */
const QUICK_FILTERS: Record<CategorySlug, string[]> = {
  "real-estate": PROPERTY_FILTERS,
  rentals: PROPERTY_FILTERS,
  cars: ["Brand", "Price", "Year"],
  yachts: ["Type", "Price", "Length"],
  "private-jets": ["Type", "Price", "Range"],
  collectibles: ["Type", "Price"],
};

const PILL_CLASS =
  "flex items-center gap-2 px-4 py-2 border border-slate-200 rounded-full text-xs font-bold uppercase transition-all hover:border-black";

const ListingFilters = ({ category }: { category: Pick<Category, "slug" | "searchPlaceholder"> }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="flex flex-col md:flex-row items-center justify-between gap-4 py-6">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setIsOpen(true)} className={`${PILL_CLASS} bg-dark text-white`}>
          <SlidersHorizontal size={14} />
          Filters{" "}
          <span className="bg-[#FFFFFF33] text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px]">
            0
          </span>
        </button>

        {QUICK_FILTERS[category.slug].map((name) => (
          <button key={name} type="button" className={PILL_CLASS}>
            {name}
            <ChevronDown size={14} />
          </button>
        ))}
      </div>

      <div className="relative w-full md:w-[350px]">
        <input
          type="text"
          aria-label={category.searchPlaceholder}
          placeholder={category.searchPlaceholder}
          className="w-full px-4 py-3 pr-10 border border-slate-200 rounded-full text-sm font-sans focus:outline-none focus:border-black"
        />
        <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-gold" size={18} />
      </div>

      <FilterModal category={category.slug} isOpen={isOpen} onClose={() => setIsOpen(false)} />
    </div>
  );
};

export default ListingFilters;
