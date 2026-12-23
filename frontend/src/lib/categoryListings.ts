import { cache } from "react";
import { type Category, categoryOf, collectionOf } from "@/data/categories";
import { CATEGORY_FILTERS } from "@/data/listingFilters";
import { listingService } from "@/services/listing.service";
import { filtersToQuery, mergeFilters, type PageQuery, parseFilters, type VisitorFilters } from "./listingFilters";

/** One large card and four rows of three. */
const PAGE_SIZE = 13;

/** The page number in ?page=; anything that is not one means the first page. */
export const pageNumber = (value: string | string[] | undefined) => {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
};

/** React's cache compares by value only for plain text, so the filters travel as their query. */
const readListingsPage = cache(
  (categorySlug: string, collectionSlug: string | undefined, page: number, query: string) => {
    const category = categoryOf(categorySlug);
    const collection = category && collectionSlug ? collectionOf(category, collectionSlug) : undefined;
    const visitor = category ? parseFilters(Object.fromEntries(new URLSearchParams(query)), category) : {};
    return listingService.getPublicListings({
      ...mergeFilters(visitor, category?.filter, collection?.filter),
      page,
      limit: PAGE_SIZE,
    });
  },
);

/** One page of a category's listings, or of one of its collections; read once per request. */
export const getListingsPage = (
  categorySlug: string,
  collectionSlug: string | undefined,
  page: number,
  filters: VisitorFilters,
) => readListingsPage(categorySlug, collectionSlug, page, filtersToQuery(filters));

/** The page number and the visitor's filters in a list's address. */
export const readListQuery = (query: PageQuery, category: Parameters<typeof parseFilters>[1]) => ({
  page: pageNumber(query.page),
  filters: parseFilters(query, category),
});

/** The brands to filter a category by; none when it has no brand filter. */
export const getBrands = async ({ slug, filter }: Category) => {
  if (!filter.category || !CATEGORY_FILTERS[slug].fields.includes("brand")) return [];
  return (await listingService.getPublicBrands(filter.category)).data ?? [];
};

/** The newest listings of a category, for its front page. */
export const getLatestListings = cache((categorySlug: string) =>
  listingService.getPublicListings({ ...categoryOf(categorySlug)?.filter, limit: 8 }),
);
