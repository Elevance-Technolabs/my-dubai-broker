import { cache } from "react";
import { categoryOf, collectionOf } from "@/data/categories";
import { listingService } from "@/services/listing.service";

/** One large card and four rows of three. */
const PAGE_SIZE = 13;

/** The page number in ?page=; anything that is not one means the first page. */
export const pageNumber = (value: string | string[] | undefined) => {
  const page = Number(value);
  return Number.isInteger(page) && page > 0 ? page : 1;
};

/** One page of a category's listings, or of one of its collections; read once per request. */
export const getListingsPage = cache((categorySlug: string, collectionSlug: string | undefined, page: number) => {
  const category = categoryOf(categorySlug);
  const collection = category && collectionSlug ? collectionOf(category, collectionSlug) : undefined;
  return listingService.getPublicListings({ ...category?.filter, ...collection?.filter, page, limit: PAGE_SIZE });
});

/** The newest listings of a category, for its front page. */
export const getLatestListings = cache((categorySlug: string) =>
  listingService.getPublicListings({ ...categoryOf(categorySlug)?.filter, limit: 8 }),
);
