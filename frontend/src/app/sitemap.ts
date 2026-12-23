import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { languageUrls, PUBLIC_PATHS, pageUrl } from "@/lib/seo";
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
  locales.map((locale) => ({
    url: pageUrl(locale, path),
    lastModified,
    alternates: { languages: languageUrls(path) },
  }));

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const listings = await liveListings();
  return [
    ...PUBLIC_PATHS.flatMap((path) => inEveryLanguage(path)),
    ...listings.flatMap((listing) => inEveryLanguage(`/details/${listing.id}`, listing.metadata.updatedAt)),
  ];
}
