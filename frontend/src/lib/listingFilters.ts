import type { Category, Collection, ListingFilter } from "@/data/categories";
import { AMENITIES, CATEGORY_FILTERS, type FilterField, LIFESTYLES } from "@/data/listingFilters";

const NUMBERS = [
  "minPrice",
  "maxPrice",
  "minBedrooms",
  "minSize",
  "maxSize",
  "minYear",
  "maxYear",
  "minLength",
  "maxLength",
  "minRange",
] as const;

type NumberFilter = (typeof NUMBERS)[number];

/** What a visitor chose on a listing page. It lives in the page's address, so it can be shared and survives Back. */
export type VisitorFilters = Partial<Record<NumberFilter, number>> & {
  search?: string;
  assetTypes?: string[];
  brands?: string[];
  features?: string[];
};

export type PageQuery = Record<string, string | string[] | undefined>;

const SEARCH_LENGTH = 100;
const MAX_BRANDS = 20;
const LARGEST = 1_000_000_000;
const FEATURES = [...AMENITIES, ...LIFESTYLES].map(({ value }) => value);

const listOf = (value: string | undefined) => (value ?? "").split(",").flatMap((item) => item.trim() || []);
const orNothing = (values: string[]) => (values.length ? values : undefined);

/** Reads the filters from the address; anything that is not a real choice is ignored. */
export const parseFilters = (query: PageQuery, category: Pick<Category, "slug">): VisitorFilters => {
  const text = (key: string) => {
    const value = query[key];
    return typeof value === "string" ? value.trim() : undefined;
  };
  const filters: VisitorFilters = {
    search: text("q")?.slice(0, SEARCH_LENGTH) || undefined,
    assetTypes: orNothing(
      CATEGORY_FILTERS[category.slug].assetTypes.filter((type) => listOf(text("type")).includes(type)),
    ),
    brands: orNothing(listOf(text("brand")?.slice(0, 500)).slice(0, MAX_BRANDS)),
    features: orNothing(FEATURES.filter((feature) => listOf(text("features")).includes(feature))),
  };
  for (const key of NUMBERS) {
    const number = Number(text(key));
    if (Number.isInteger(number) && number > 0 && number <= LARGEST) filters[key] = number;
  }
  return filters;
};

/** The filters as they are written in the address, without the question mark; empty when there are none. */
export const filtersToQuery = ({ search, assetTypes, brands, features, ...numbers }: VisitorFilters) => {
  const query = new URLSearchParams();
  const lists = { type: assetTypes, brand: brands, features };
  if (search) query.set("q", search);
  for (const [key, values] of Object.entries(lists)) if (values?.length) query.set(key, values.join());
  for (const key of NUMBERS) if (numbers[key] !== undefined) query.set(key, String(numbers[key]));
  return query.toString();
};

/** The address of a list with these filters, at a page of it. */
export const filteredPath = (path: string, filters: VisitorFilters, page = 1) => {
  const query = [filtersToQuery(filters), page > 1 && `page=${page}`].filter(Boolean).join("&");
  return query ? `${path}?${query}` : path;
};

/** The values behind each filter control. */
const FIELD_KEYS: Record<FilterField, (keyof VisitorFilters)[]> = {
  type: ["assetTypes"],
  brand: ["brands"],
  price: ["minPrice", "maxPrice"],
  beds: ["minBedrooms"],
  size: ["minSize", "maxSize"],
  year: ["minYear", "maxYear"],
  length: ["minLength", "maxLength"],
  range: ["minRange"],
  amenities: ["features"],
  lifestyle: ["features"],
};

/** The part of the features that belongs to a control: amenities and lifestyle share one list. */
export const featuresOf = (field: FilterField) => (field === "amenities" ? AMENITIES : LIFESTYLES);

export const isFieldActive = (filters: VisitorFilters, field: FilterField) =>
  field === "amenities" || field === "lifestyle"
    ? featuresOf(field).some(({ value }) => filters.features?.includes(value))
    : FIELD_KEYS[field].some((key) => filters[key] !== undefined);

/** The filters without the choices of these controls. */
export const clearFields = (filters: VisitorFilters, fields: FilterField[]): VisitorFilters => {
  const cleared = { ...filters };
  for (const field of fields) {
    if (field === "amenities" || field === "lifestyle") {
      const own = featuresOf(field).map(({ value }) => value);
      cleared.features = orNothing((cleared.features ?? []).filter((feature) => !own.includes(feature)));
    } else {
      for (const key of FIELD_KEYS[field]) delete cleared[key];
    }
  }
  return cleared;
};

/** The controls a page offers: not those its own area, brand or type already decides. */
export const fieldsFor = ({ slug }: Pick<Category, "slug">, collection?: Pick<Collection, "filter">) =>
  CATEGORY_FILTERS[slug].fields.filter(
    (field) =>
      !(field === "type" && collection?.filter.assetTypes) && !(field === "brand" && collection?.filter.brands),
  );

/** What the API is asked for. The page's own filter wins over the visitor's. */
export const mergeFilters = (visitor: VisitorFilters, ...own: (ListingFilter | undefined)[]) =>
  Object.assign({}, visitor, ...own) as VisitorFilters & ListingFilter;
