"use client";

import { Search, SlidersHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Category } from "@/data/categories";
import { CATEGORY_FILTERS, type FilterField } from "@/data/listingFilters";
import { filteredPath, isFieldActive, type VisitorFilters } from "@/lib/listingFilters";
import { cn } from "@/lib/utils/cn";
import FilterModal from "./FilterModal";
import QuickFilter, { PILL_CLASS } from "./QuickFilter";

export type ListingFiltersProps = {
  category: Pick<Category, "slug" | "searchPlaceholder">;
  /** The list's own address, without filters. */
  path: string;
  filters: VisitorFilters;
  fields: FilterField[];
  brands: string[];
};

/** The filters and search box of a list. A choice opens the same page with it in the address. */
const ListingFilters = ({ category, path, filters, fields, brands }: ListingFiltersProps) => {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const { slug, searchPlaceholder } = category;
  const activeCount = fields.filter((field) => isFieldActive(filters, field)).length;

  const apply = (next: VisitorFilters) => {
    setIsOpen(false);
    startTransition(() => router.push(filteredPath(path, next), { scroll: false }));
  };

  const search = (form: FormData) => {
    const text = String(form.get("q") ?? "").trim();
    apply({ ...filters, search: text || undefined });
  };

  return (
    <div
      aria-busy={isPending}
      className={cn(
        "flex flex-col md:flex-row items-center justify-between gap-4 py-6 transition-opacity",
        isPending && "opacity-60",
      )}
    >
      <div className="relative md:static flex flex-wrap items-center gap-2 w-full md:w-auto">
        <button type="button" onClick={() => setIsOpen(true)} className={`${PILL_CLASS} bg-dark text-white`}>
          <SlidersHorizontal size={14} />
          Filters{" "}
          <span className="bg-[#FFFFFF33] text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px]">
            {activeCount}
          </span>
        </button>

        {CATEGORY_FILTERS[slug].quick
          .filter((field) => fields.includes(field))
          .map((field) => (
            <QuickFilter key={field} field={field} category={slug} filters={filters} brands={brands} onApply={apply} />
          ))}
      </div>

      <search className="w-full md:w-[350px] shrink-0">
        <form
          className="relative"
          onSubmit={(event) => {
            event.preventDefault();
            search(new FormData(event.currentTarget));
          }}
        >
          <input
            // A new address brings its own text, also after Back.
            key={filters.search}
            type="search"
            name="q"
            maxLength={100}
            defaultValue={filters.search}
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            className="w-full px-4 py-3 pr-12 border border-slate-200 rounded-full text-sm font-sans focus:outline-none focus:border-black [&::-webkit-search-cancel-button]:hidden"
          />
          <button
            type="submit"
            aria-label="Search"
            className="absolute right-0 top-0 h-full px-4 text-gold hover:text-gold-hover"
          >
            <Search size={18} />
          </button>
        </form>
      </search>

      {isOpen && (
        <FilterModal
          category={slug}
          fields={fields}
          filters={filters}
          brands={brands}
          onApply={apply}
          onClose={() => setIsOpen(false)}
        />
      )}
    </div>
  );
};

export default ListingFilters;
