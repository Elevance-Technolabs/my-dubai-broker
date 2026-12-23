import { SITE_URL } from "@/core/env";
import type { Locale } from "@/i18n/config";
import type { Listing } from "@/types/listing";
import { pageUrl, SITE_NAME } from "./seo";

/** What search engines read about the page (schema.org). */
type StructuredData = Record<string, unknown>;

export const organizationData = (): StructuredData => ({
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/images/logo/light-logo.svg`,
});

export const faqData = (questions: { question: string; answer: string }[]): StructuredData => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: questions.map(({ question, answer }) => ({
    "@type": "Question",
    name: question,
    acceptedAnswer: { "@type": "Answer", text: answer },
  })),
});

/** Only facts already shown on the listing page; a price on request is left out. */
export const listingData = (listing: Listing, locale: Locale): StructuredData => {
  const url = pageUrl(locale, `/details/${listing.id}`);
  return {
    "@context": "https://schema.org",
    "@type": listing.type === "REAL_ESTATE" ? "RealEstateListing" : listing.type === "CAR" ? "Car" : "Product",
    name: listing.title,
    description: listing.description,
    url,
    image: listing.media.photos,
    ...(listing.price > 0 && {
      offers: { "@type": "Offer", price: listing.price, priceCurrency: listing.currency, url },
    }),
  };
};
