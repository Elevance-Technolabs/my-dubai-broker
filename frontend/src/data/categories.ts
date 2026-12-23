import { slugify } from "@/lib/utils/slugify";
import type { HomeDict } from "@/types/dictionary";
import type { CompanyCategory } from "@/types/enums";

/** Which public listings a page shows; the same names as the API's query (backend: listings.controller.ts). */
export type ListingFilter = {
  category?: CompanyCategory;
  assetTypes?: string[];
  offeringTypes?: string[];
  area?: string;
  /** Car makes, yacht builders or aircraft manufacturers. */
  brands?: string[];
};

/** A page for one area, brand or type inside a category, e.g. /real-estate/palm-jumeirah. */
export type Collection = {
  slug: string;
  name: string;
  title: string;
  description: string;
  filter: ListingFilter;
};

export type CategorySlug = "real-estate" | "cars" | "yachts" | "private-jets" | "collectibles" | "rentals";

export type Category = {
  slug: CategorySlug;
  /** Its name in the texts (home.json menu, category.json hero). */
  key: Exclude<keyof HomeDict["navbar"]["menu"], "theView">;
  name: string;
  filter: ListingFilter;
  heroImage: string;
  searchPlaceholder: string;
  collections: Collection[];
};

const REVIEWED = "Every listing is reviewed before it is shown.";

const area = (name: string): Collection => ({
  slug: slugify(name),
  name,
  title: `Luxury Properties in ${name}`,
  description: `Luxury villas, apartments and penthouses in ${name}, Dubai, from verified agencies and developers. ${REVIEWED}`,
  filter: { area: name },
});

const brand =
  (kind: string, sellers: string) =>
  (name: string): Collection => ({
    slug: slugify(name),
    name,
    title: `${name} ${kind} in Dubai`,
    description: `${name} ${kind.toLowerCase()} in Dubai from verified ${sellers}, with photos, specifications and price. ${REVIEWED}`,
    filter: { brands: [name] },
  });

const type = (name: string, title: string, about: string, filter: ListingFilter): Collection => ({
  slug: slugify(name),
  name,
  title,
  description: `${about} ${REVIEWED}`,
  filter,
});

const carBrand = brand("Cars", "dealers");
const yachtBrand = brand("Yachts", "brokers");
const aircraftBrand = brand("Aircraft", "aviation companies");

export const CATEGORIES: readonly Category[] = [
  {
    slug: "real-estate",
    key: "realEstate",
    name: "Real Estate",
    filter: { category: "REAL_ESTATE" },
    heroImage: "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?q=80&w=1920&auto=format&fit=crop",
    searchPlaceholder: "Search by location, community, or lifestyle",
    collections: [
      area("Palm Jumeirah"),
      area("Downtown Dubai"),
      area("Dubai Marina"),
      area("Emirates Hills"),
      area("Dubai Hills Estate"),
      area("Jumeirah Bay Island"),
      area("Business Bay"),
      area("District One"),
      area("Al Barari"),
      type("Villas", "Luxury Villas in Dubai", "Beachfront, golf and gated-community villas in Dubai.", {
        assetTypes: ["VILLA"],
      }),
      type("Apartments", "Luxury Apartments in Dubai", "High-end apartments in Dubai's leading communities.", {
        assetTypes: ["APARTMENT"],
      }),
      type("Penthouses", "Luxury Penthouses in Dubai", "Penthouses in Dubai with skyline and waterfront views.", {
        assetTypes: ["PENTHOUSE"],
      }),
      type("Commercial", "Commercial Property in Dubai", "Offices, retail units and warehouses in Dubai.", {
        assetTypes: ["OFFICE", "RETAIL", "WAREHOUSE"],
      }),
      type("Off-Plan", "Off-Plan Luxury Property in Dubai", "New luxury projects in Dubai, sold before completion.", {
        offeringTypes: ["OFF_PLAN"],
      }),
    ],
  },
  {
    slug: "cars",
    key: "cars",
    name: "Cars",
    filter: { category: "CARS" },
    heroImage: "https://images.unsplash.com/photo-1687634366100-547fd24324f1?q=80&w=1920&auto=format&fit=crop",
    searchPlaceholder: "Search by make, model (e.g. Ferrari, Porsche)",
    collections: ["Rolls-Royce", "Bentley", "Ferrari", "Lamborghini", "Porsche", "Aston Martin", "Bugatti"].map(
      carBrand,
    ),
  },
  {
    slug: "yachts",
    key: "yachts",
    name: "Yachts",
    filter: { category: "YACHTS" },
    heroImage: "https://images.unsplash.com/photo-1699309207660-d6aa251d21ac?q=80&w=1920&auto=format&fit=crop",
    searchPlaceholder: "Search by builder, model, or year",
    collections: [
      ...["Azimut", "Sunseeker", "Benetti", "Riva", "Princess"].map(yachtBrand),
      type("Superyachts", "Superyachts in Dubai", "Superyachts available in Dubai and the UAE.", {
        assetTypes: ["SUPER_YACHT"],
      }),
      type("Motor Yachts", "Motor Yachts in Dubai", "Motor yachts available in Dubai and the UAE.", {
        assetTypes: ["MOTOR_YACHT"],
      }),
      type("Charter", "Luxury Yacht Charter in Dubai", "Yachts to charter in Dubai from verified companies.", {
        offeringTypes: ["CHARTER"],
      }),
    ],
  },
  {
    slug: "private-jets",
    key: "jets",
    name: "Private Jets",
    filter: { category: "PRIVATE_AVIATION" },
    heroImage: "https://images.unsplash.com/photo-1687176606993-0d659e63bb02?q=80&w=1920&auto=format&fit=crop",
    searchPlaceholder: "Search by manufacturer, model, or year",
    collections: [
      ...["Gulfstream", "Bombardier", "Dassault", "Embraer", "Airbus"].map(aircraftBrand),
      type("Helicopters", "Helicopters in Dubai", "Helicopters for sale and charter in Dubai.", {
        assetTypes: ["HELICOPTER"],
      }),
      type("Charter", "Private Jet & Helicopter Charter in Dubai", "Private aircraft to charter in Dubai.", {
        offeringTypes: ["CHARTER"],
      }),
    ],
  },
  {
    slug: "collectibles",
    key: "collectibles",
    name: "Collectibles",
    filter: { category: "COLLECTIBLES" },
    heroImage: "https://images.unsplash.com/photo-1523293182086-7651a899d37f?q=80&w=1920&auto=format&fit=crop",
    searchPlaceholder: "Search by artist, brand, or reference",
    collections: [],
  },
  {
    slug: "rentals",
    key: "rentals",
    name: "Rentals",
    filter: { offeringTypes: ["LONG_TERM_RENT", "SHORT_TERM_RENT"] },
    heroImage: "https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?q=80&w=1920&auto=format&fit=crop",
    searchPlaceholder: "Search by location, community, or property type",
    collections: [],
  },
];

export const categoryOf = (slug: string) => CATEGORIES.find((category) => category.slug === slug);

export const collectionOf = (category: Category, slug: string) =>
  category.collections.find((collection) => collection.slug === slug);

export const categoryPath = ({ slug }: Pick<Category, "slug">) => `/${slug}` as const;
export const allListingsPath = ({ slug }: Pick<Category, "slug">) => `/${slug}/listings` as const;
export const collectionPath = (category: Category, { slug }: Pick<Collection, "slug">) => `/${category.slug}/${slug}`;

/** The page behind a search idea such as "Palm Jumeirah Villas": its area, brand or type, or else `fallback`. */
export const ideaPath = (slug: CategorySlug, idea: string, fallback: string) => {
  const category = categoryOf(slug);
  const text = idea.toLowerCase();
  const collection = category?.collections.find(({ name }) => text.includes(name.toLowerCase()));
  return category && collection ? collectionPath(category, collection) : fallback;
};
