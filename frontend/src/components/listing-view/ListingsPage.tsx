import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import JsonLd from "@/components/seo/JsonLd";
import Pagination from "@/components/ui/Pagination";
import type { Category, Collection } from "@/data/categories";
import { type Locale, localePath } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { getBrands } from "@/lib/categoryListings";
import { fieldsFor, filteredPath, filtersToQuery, type VisitorFilters } from "@/lib/listingFilters";
import { type Crumb, collectionData } from "@/lib/structuredData";
import type { listingService } from "@/services/listing.service";
import type { Listing } from "@/types/listing";
import ListingView from "./ListingView";

type ListingsPageProps = {
  locale: Locale;
  category: Category;
  /** The area, brand or type the page is about. */
  collection?: Collection;
  filters: VisitorFilters;
  page: number;
  result: Awaited<ReturnType<typeof listingService.getPublicListings>>;
  info: { path: string; title: string; description: string };
  steps: Crumb[];
  intro?: string;
  /** Shown instead when the page itself has no listings. */
  alternatives?: Listing[];
};

/** A full page of listings: a whole category, or one of its areas, brands or types. */
export default async function ListingsPage({
  locale,
  category,
  collection,
  filters,
  page,
  result,
  info,
  steps,
  intro,
  alternatives = [],
}: ListingsPageProps) {
  const t = await getDictionary(locale, ["home"]);
  const brands = await getBrands(category);
  const fields = fieldsFor(category, collection).filter((field) => field !== "brand" || brands.length > 0);
  const path = localePath(locale, info.path);
  const listings = result.data?.listings ?? [];

  return (
    <main>
      <JsonLd data={collectionData({ ...info, listings }, locale)} />
      <Navbar
        t={t.home}
        locale={locale}
        textClassName="text-black"
        wrapperClassName="shadow-md"
        loginBtnClasses="text-black border-slate-200"
        sellWithUsClassName="text-black"
      />

      {!result.success && (
        <div className="page-container pt-32">
          <p className="text-sm text-red-500 font-light bg-red-50 border border-red-100 px-4 py-3">
            We couldn&apos;t load these listings right now. Please refresh the page.
          </p>
        </div>
      )}

      <ListingView
        title={info.title}
        intro={intro}
        steps={steps}
        locale={locale}
        categoryName={category.name}
        filterProps={{
          category: { slug: category.slug, searchPlaceholder: category.searchPlaceholder },
          path,
          filters,
          fields,
          brands,
        }}
        isFiltered={result.success && filtersToQuery(filters) !== ""}
        total={result.data?.pagination.total ?? 0}
        listings={listings}
        alternatives={alternatives}
      >
        <Pagination
          page={page}
          totalPages={result.data?.pagination.totalPages ?? 1}
          hrefFor={(number) => filteredPath(path, filters, number)}
        />
      </ListingView>

      <Footer t={t.home} />
    </main>
  );
}
