import type { Metadata } from "next";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import PageHero from "@/components/layout/PageHero";
import SectionWrapper from "@/components/layout/SectionWrapper";
import Newsletter from "@/components/newsletter/Newsletter";
import CarCategoryView from "@/components/views/CarCategoryView";
import JetCategoryView from "@/components/views/JetCategoryView";
import RealEstateCategoryView from "@/components/views/RealEstateCategoryView";
import YachtCategoryView from "@/components/views/YachtCategoryView";
import {
  CAR_HERO,
  COLLECTIBLES_HERO,
  JETS_HERO,
  REAL_ESTATE_HERO,
  RENTALS_HERO,
  YACHTS_HERO,
} from "@/data/category-data";
import type { Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { categoryForPath } from "@/lib/categoryPages";
import { buildMetadata, PUBLIC_PATHS, pageText } from "@/lib/seo";
import { listingService } from "@/services/listing.service";
import type { Listing } from "@/types/listing";

type Props = {
  params: Promise<{
    locale: string;
    type: string;
  }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, type } = await params;
  // Other spellings of a category (e.g. automotive) show the real estate or default texts.
  const path = PUBLIC_PATHS.find((page) => page === `/category/${type}`) ?? "/category/realEstate";
  return buildMetadata({ locale: locale as Locale, path, ...pageText(locale as Locale, path) });
}

export default async function Page({ params }: Props) {
  const { locale, type } = await params;
  const t = await getDictionary(locale, ["home", "category"]);

  const response = await listingService.getPublicListings({
    categoryType: categoryForPath(type),
    limit: 8,
  });
  const listings: Listing[] = response.success && response.data ? response.data.listings : [];

  const heroData =
    type === "cars" || type === "automotive"
      ? CAR_HERO
      : type === "yachts"
        ? YACHTS_HERO
        : type === "jets"
          ? JETS_HERO
          : type === "rentals"
            ? RENTALS_HERO
            : type === "collectibles"
              ? COLLECTIBLES_HERO
              : REAL_ESTATE_HERO;

  const heroes: Record<string, { title: string; subtitle: string }> = t.category.hero;
  const heroContent = heroes[type] ?? t.category.hero.realEstate;

  const isCarListing = type === "cars";
  const isYachtListing = type === "yachts";
  const isJetListing = type === "jets";

  const getSearchPlaceholder = (type: string) => {
    switch (type) {
      case "cars":
      case "automotive":
        return "Search by make, model (e.g. Ferrari, Porsche)";
      case "yachts":
        return "Search by builder, length, or year";
      case "jets":
        return "Search by manufacturer, range, or speed";
      case "rentals":
        return "Search by location, duration, or property type";
      case "collectibles":
        return "Search by artist, brand, or era";
      default:
        return "Search by location, community, or lifestyle";
    }
  };

  return (
    <main>
      <Navbar t={t.home} locale={locale as Locale} />

      <PageHero
        title={heroContent.title}
        subtitle={heroContent.subtitle}
        backgroundImage={heroData.backgroundImage}
        className="h-[80vh] min-h-[500px]"
        searchPlaceholder={getSearchPlaceholder(type)}
      />

      {isCarListing ? (
        <CarCategoryView type={type} listings={listings} />
      ) : isYachtListing ? (
        <YachtCategoryView type={type} t={t.category} listings={listings} />
      ) : isJetListing ? (
        <JetCategoryView type={type} t={t.category} listings={listings} />
      ) : (
        <RealEstateCategoryView type={type} listings={listings} />
      )}

      {!isYachtListing && !isJetListing && (
        <SectionWrapper bg="bg-bg-light">
          <Newsletter t={t.home} />
        </SectionWrapper>
      )}

      <Footer t={t.home} />
    </main>
  );
}
