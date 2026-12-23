import type { MetadataRoute } from "next";
import { CATEGORIES } from "@/data/categories";
import { liveLocales } from "@/i18n/config";
import { LISTED_PATHS, languageUrls, pageUrl } from "@/lib/seo";
import { listingService } from "@/services/listing.service";
import type { Listing } from "@/types/listing";

/** Rebuilt at most once an hour. */
export const revalidate = 3600;

const PAGE_SIZE = 100;

async function liveListings(): Promise<Listing[]> {
  const listings: Listing[] = [];
  for (let page = 1; ; page++) {
    const { data } = await listingService.getPublicListings({ page, limit: PAGE_SIZE });
    if (!data) return listings;
    listings.push(...data.listings);
    if (page >= data.pagination.totalPages) return listings;
  }
}

const inEveryLanguage = (path: string, lastModified?: string): MetadataRoute.Sitemap =>
  liveLocales.map((locale) => {
    const languages = languageUrls(path);
    return { url: pageUrl(locale, path), lastModified, ...(languages && { alternates: { languages } }) };
  });

/** The pages that show listings, each with the date its newest listing changed. Pages without any are left out. */
const pagesWithListings = (listings: Listing[]) => {
  const pages = new Map<string, string>();
  for (const listing of listings) {
    for (const path of listing.shownOn) {
      const changed = listing.metadata.updatedAt;
      if (changed > (pages.get(path) ?? "")) pages.set(path, changed);
    }
  }
  return pages;
};

const isCategoryPage = (path: string) => CATEGORIES.some(({ slug }) => path.split("/")[1] === slug);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const listings = await liveListings();
  return [
    ...LISTED_PATHS.filter((path) => !isCategoryPage(path)).flatMap((path) => inEveryLanguage(path)),
    ...[...pagesWithListings(listings)].flatMap(([path, changed]) => inEveryLanguage(path, changed)),
    ...listings.flatMap((listing) => inEveryLanguage(listing.path, listing.metadata.updatedAt)),
  ];
}
