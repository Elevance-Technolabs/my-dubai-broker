import { COMPANY } from "@/core/company";
import { SITE_URL } from "@/core/env";
import type { Locale } from "@/i18n/config";
import type { Listing } from "@/types/listing";
import { pageUrl, SITE_NAME } from "./seo";
import { resolveListingPrice } from "./utils/listingPrice";

/** What search engines read about the page (schema.org). */
type StructuredData = Record<string, unknown>;

/** One step of the path to a page; the last one is the page itself. */
export type Crumb = { name: string; path: string };

const CONTEXT = { "@context": "https://schema.org" };
const ORGANIZATION_ID = `${SITE_URL}/#organization`;

export const organizationData = (): StructuredData => ({
  ...CONTEXT,
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/images/logo/dark-logo.svg`,
  email: COMPANY.email,
  telephone: COMPANY.phone,
  address: COMPANY.address && { "@type": "PostalAddress", streetAddress: COMPANY.address, addressCountry: "AE" },
  sameAs: Object.values(COMPANY.social),
});

export const websiteData = (): StructuredData => ({
  ...CONTEXT,
  "@type": "WebSite",
  name: SITE_NAME,
  url: SITE_URL,
  publisher: { "@id": ORGANIZATION_ID },
});

export const breadcrumbData = (steps: Crumb[], locale: Locale): StructuredData => ({
  ...CONTEXT,
  "@type": "BreadcrumbList",
  itemListElement: steps.map(({ name, path }, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name,
    item: pageUrl(locale, path),
  })),
});

type CollectionPage = { path: string; title: string; description: string; listings: Listing[] };

/** A page that lists listings. */
export const collectionData = (
  { path, title, description, listings }: CollectionPage,
  locale: Locale,
): StructuredData => ({
  ...CONTEXT,
  "@type": "CollectionPage",
  name: title,
  description,
  url: pageUrl(locale, path),
  mainEntity: {
    "@type": "ItemList",
    itemListElement: listings.map((listing, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: listing.title,
      url: pageUrl(locale, listing.path),
    })),
  },
});

export const faqData = (questions: { question: string; answer: string }[]): StructuredData => ({
  ...CONTEXT,
  "@type": "FAQPage",
  mainEntity: questions.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
});

type Article = { path: string; title: string; description: string; image: string; published: string };

export const articleData = (
  { path, title, description, image, published }: Article,
  locale: Locale,
): StructuredData => ({
  ...CONTEXT,
  "@type": "Article",
  headline: title,
  description,
  image,
  datePublished: published,
  mainEntityOfPage: pageUrl(locale, path),
  author: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
  publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
});

/** UN/CEFACT codes for a price per hour, day, month and year. */
const UNIT_CODES: Record<string, string> = { " / hr": "HUR", " / day": "DAY", " / mo": "MON", " / yr": "ANN" };

const quantity = (value: number | undefined, unitCode: string) =>
  value ? { "@type": "QuantitativeValue", value, unitCode } : undefined;

const brandNamed = (name: string) => ({ "@type": "Brand", name });

const offerData = (listing: Listing, url: string) => {
  const { amount: price, suffix } = resolveListingPrice(listing.pricing);
  if (!price || listing.pricing.priceOnRequest) return {};
  const priceCurrency = listing.currency;
  const unitCode = UNIT_CODES[suffix];
  return {
    offers: {
      "@type": "Offer",
      url,
      price,
      priceCurrency,
      availability: "https://schema.org/InStock",
      ...(unitCode && {
        businessFunction: "http://purl.org/goodrelations/v1#LeaseOut",
        priceSpecification: { "@type": "UnitPriceSpecification", price, priceCurrency, unitCode },
      }),
      ...(listing.company?.name && { seller: { "@type": "Organization", name: listing.company.name } }),
    },
  };
};

const detailsData = (listing: Listing): StructuredData => {
  switch (listing.type) {
    case "REAL_ESTATE":
      return {
        "@type": "RealEstateListing",
        datePosted: listing.metadata.createdAt,
        about: {
          "@type": "Residence",
          name: listing.title,
          numberOfBedrooms: listing.bedrooms || undefined,
          numberOfBathroomsTotal: listing.bathrooms || undefined,
          floorSize: quantity(listing.builtUpArea, "FTK"),
          address: listing.location?.name && {
            "@type": "PostalAddress",
            addressLocality: listing.location.name,
            addressCountry: "AE",
          },
        },
      };
    case "CAR":
      return {
        "@type": "Car",
        brand: brandNamed(listing.brand),
        model: listing.model,
        vehicleModelDate: listing.year ? String(listing.year) : undefined,
        mileageFromOdometer: quantity(listing.mileage, "KMT"),
        vehicleTransmission: listing.transmission || undefined,
        color: listing.color || undefined,
      };
    case "YACHT":
      return { "@type": "Product", category: "Yacht", brand: brandNamed(listing.make), model: listing.model };
    default:
      return {
        "@type": "Product",
        category: listing.type === "HELICOPTER" ? "Helicopter" : "Private jet",
        brand: brandNamed(listing.manufacturer),
        model: listing.model,
      };
  }
};

/** Only facts already shown on the listing page; a price on request is left out. */
export const listingData = (listing: Listing, locale: Locale): StructuredData => {
  const url = pageUrl(locale, listing.path);
  return {
    ...CONTEXT,
    ...detailsData(listing),
    name: listing.title,
    description: listing.description,
    url,
    image: listing.media.photos,
    ...offerData(listing, url),
  };
};
