import type { CategorySlug } from "./categories";

export type FilterField =
  | "type"
  | "brand"
  | "price"
  | "beds"
  | "size"
  | "year"
  | "length"
  | "range"
  | "amenities"
  | "lifestyle";

export const FIELD_LABELS: Record<FilterField, string> = {
  type: "Type",
  brand: "Brand",
  price: "Price",
  beds: "Beds",
  size: "Size",
  year: "Year",
  length: "Length",
  range: "Range",
  amenities: "Amenities",
  lifestyle: "Lifestyle",
};

type CategoryFilters = {
  /** Every filter in the filter window. */
  fields: FilterField[];
  /** Those with a button of their own. */
  quick: FilterField[];
  assetTypes: string[];
  /** The stops of the price slider, in AED. */
  prices: number[];
};

const THOUSAND = 1_000;
const MILLION = 1_000_000;
const inThousands = (...values: number[]) => values.map((value) => value * THOUSAND);
const inMillions = (...values: number[]) => values.map((value) => value * MILLION);

const PROPERTY: Omit<CategoryFilters, "prices"> = {
  fields: ["type", "price", "beds", "size", "amenities", "lifestyle"],
  quick: ["type", "price", "beds", "amenities", "lifestyle"],
  assetTypes: ["VILLA", "APARTMENT", "PENTHOUSE", "TOWNHOUSE", "OFFICE", "RETAIL", "WAREHOUSE", "LAND"],
};

export const CATEGORY_FILTERS: Record<CategorySlug, CategoryFilters> = {
  "real-estate": { ...PROPERTY, prices: inMillions(0.5, 1, 2, 3, 5, 7.5, 10, 15, 20, 30, 50, 75, 100, 200) },
  rentals: { ...PROPERTY, prices: inThousands(5, 10, 25, 50, 100, 200, 300, 500, 750, 1000, 2000, 5000) },
  cars: {
    fields: ["brand", "type", "price", "year"],
    quick: ["brand", "price", "year"],
    assetTypes: ["SEDAN", "SUV", "SPORTS_CAR", "CONVERTIBLE", "TRUCK", "VAN", "MOTORCYCLE"],
    prices: inThousands(100, 250, 500, 750, 1000, 1500, 2000, 3000, 5000, 10_000, 20_000),
  },
  yachts: {
    fields: ["type", "brand", "price", "length", "year"],
    quick: ["type", "price", "length"],
    assetTypes: ["MOTOR_YACHT", "SAILING_YACHT", "SUPER_YACHT", "SPEED_BOAT", "CATAMARAN"],
    prices: inMillions(0.5, 1, 2.5, 5, 10, 20, 30, 50, 100, 200),
  },
  "private-jets": {
    fields: ["type", "brand", "price", "range", "year"],
    quick: ["type", "price", "range"],
    assetTypes: ["JET", "TURBOPROP", "HELICOPTER"],
    prices: inMillions(5, 10, 25, 50, 75, 100, 150, 200, 300),
  },
  collectibles: {
    fields: ["type", "price"],
    quick: ["type", "price"],
    assetTypes: ["WATCH", "ART", "JEWELLERY", "HANDBAG", "WINE_SPIRITS", "COINS_STAMPS", "OTHER_COLLECTIBLE"],
    prices: inThousands(10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10_000),
  },
};

export const BEDROOMS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
/** Square feet. */
export const SIZES = [500, 1000, 1500, 2000, 3000, 4000, 5000, 7500, 10_000, 15_000, 20_000, 30_000];
/** Feet. */
export const LENGTHS = [30, 40, 50, 60, 80, 100, 130, 165, 200, 300];
/** Nautical miles. */
export const RANGES = [300, 1000, 2000, 3000, 4000, 5000, 6000, 7000];

const YEARS_AGO = [40, 30, 20, 15, 10, 8, 6, 5, 4, 3, 2, 1, 0];
export const yearStops = () => YEARS_AGO.map((years) => new Date().getFullYear() - years);

/** Property features; the values are the API's names (backend: listings.search.ts). */
export const AMENITIES = [
  { value: "pool", label: "Pool" },
  { value: "garden", label: "Garden" },
  { value: "gym", label: "Gym" },
  { value: "parking", label: "Parking" },
  { value: "elevator", label: "Elevator" },
  { value: "smartHome", label: "Smart home" },
  { value: "concierge", label: "Concierge" },
  { value: "security", label: "Security" },
];
export const LIFESTYLES = [
  { value: "beachfront", label: "Beachfront" },
  { value: "seaView", label: "Sea view" },
  { value: "golf", label: "Golf" },
  { value: "gated", label: "Gated community" },
  { value: "pets", label: "Pet-friendly" },
  { value: "familyFriendly", label: "Family-friendly" },
];
