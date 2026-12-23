import type { Dictionary } from "@/types/dictionary";

/** The dictionaries the listing pages load for the forms. */
export const LISTING_FORM_DICTIONARIES = [
  "carListing",
  "yachtListing",
  "realEstateListing",
  "jetListing",
  "helicopterListing",
] as const;
export type ListingFormDicts = Pick<Dictionary, (typeof LISTING_FORM_DICTIONARIES)[number]>;
