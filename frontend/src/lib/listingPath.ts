import {
  allListingsPath,
  CATEGORIES,
  type Category,
  type Collection,
  categoryPath,
  collectionPath,
  type ListingFilter,
} from "@/data/categories";
import type { ListingRecord } from "@/types/listingRecord";
import { slugify } from "./utils/slugify";

type PlacedListing = Pick<
  ListingRecord,
  "publicRef" | "title" | "category" | "assetType" | "pricing" | "location" | "details"
>;

const PUBLIC_REF = /(?:^|-)(mdb-[a-z]{2}-\d+)$/;

/** The listing's reference at the end of its address ("...-mdb-cr-00001"), or undefined. */
export const refFromSlug = (slug: string) => PUBLIC_REF.exec(slug)?.[1];

/** Car make, yacht builder or aircraft manufacturer. */
const brandOf = ({ details }: PlacedListing) => {
  const name = details.make ?? details.builder ?? details.manufacturer;
  return typeof name === "string" ? name : "";
};

/** Whether the API would return the listing for this filter (backend: getPublicListings). */
const matches = (listing: PlacedListing, { category, assetTypes, offeringTypes, area, brands }: ListingFilter) =>
  (!category || listing.category === category) &&
  (!assetTypes || assetTypes.includes(listing.assetType)) &&
  (!offeringTypes || offeringTypes.includes(listing.pricing.offeringType)) &&
  (!area || (listing.location.area ?? "").toLowerCase().includes(area.toLowerCase())) &&
  (!brands || brands.some((brand) => brandOf(listing).toLowerCase().startsWith(brand.toLowerCase())));

/** The addresses of every category and collection page that shows the listing. */
export const pagesShowing = (listing: PlacedListing) =>
  CATEGORIES.filter(({ filter }) => matches(listing, filter)).flatMap((category): string[] => [
    categoryPath(category),
    allListingsPath(category),
    ...category.collections
      .filter(({ filter }) => matches(listing, filter))
      .map((collection) => collectionPath(category, collection)),
  ]);

/** Where a listing sits on the website: its category and, when that has a page, its area or brand. */
const placeOf = (listing: PlacedListing): { category: Category; collection?: Collection } => {
  const category = CATEGORIES.find(({ filter }) => filter.category === listing.category) ?? CATEGORIES[0];
  const collection = category.collections.find(
    ({ filter }) => (filter.area || filter.brands) && matches(listing, filter),
  );
  return { category, collection };
};

/** The pages above a listing, for its breadcrumb. */
export const placeSteps = (listing: PlacedListing) => {
  const { category, collection } = placeOf(listing);
  return [
    { name: category.name, path: categoryPath(category) as string },
    ...(collection ? [{ name: collection.name, path: collectionPath(category, collection) }] : []),
  ];
};

/** The listing's address: /cars/rolls-royce/2024-rolls-royce-cullinan-mdb-cr-00001. The reference finds it again. */
export const listingPath = (listing: PlacedListing) => {
  const { category, collection } = placeOf(listing);
  const group =
    collection?.slug ||
    slugify(listing.location.area && category.slug === "real-estate" ? listing.location.area : brandOf(listing));
  const name = [slugify(listing.title), listing.publicRef.toLowerCase()].filter(Boolean).join("-");
  return `/${category.slug}/${group || slugify(listing.assetType)}/${name}`;
};
