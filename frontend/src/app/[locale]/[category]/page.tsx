import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import PageHero from "@/components/layout/PageHero";
import SectionWrapper from "@/components/layout/SectionWrapper";
import Newsletter from "@/components/newsletter/Newsletter";
import JsonLd from "@/components/seo/JsonLd";
import CarCategoryView from "@/components/views/CarCategoryView";
import JetCategoryView from "@/components/views/JetCategoryView";
import RealEstateCategoryView from "@/components/views/RealEstateCategoryView";
import YachtCategoryView from "@/components/views/YachtCategoryView";
import { allListingsPath, CATEGORIES, categoryOf, categoryPath, collectionPath } from "@/data/categories";
import { type LocaleParams, localePath } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";
import { getLatestListings } from "@/lib/categoryListings";
import { buildMetadata, pageText } from "@/lib/seo";
import { breadcrumbData, collectionData } from "@/lib/structuredData";

type Props = { params: Promise<LocaleParams & { category: string }> };

// Prebuilt and refreshed every minute, like the home page. Any other word is a 404.
export const revalidate = 60;
export const dynamicParams = false;
export const generateStaticParams = () => CATEGORIES.map(({ slug }) => ({ category: slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, category: slug } = await params;
  const category = categoryOf(slug);
  if (!category) notFound();
  const { data } = await getLatestListings(slug);
  const path = categoryPath(category);
  return buildMetadata({
    locale,
    path,
    ...pageText(locale, path),
    image: { url: category.heroImage, alt: pageText(locale, path).title },
    // A category without listings yet stays out of search results until it has one.
    listed: data?.pagination.total !== 0,
  });
}

export default async function CategoryPage({ params }: Props) {
  const { locale, category: slug } = await params;
  const category = categoryOf(slug);
  if (!category) notFound();
  const t = await getDictionary(locale, ["home", "category"]);
  const { data } = await getLatestListings(slug);
  const listings = data?.listings ?? [];

  const path = categoryPath(category);
  const hero = t.category.hero[category.key];
  const isYachts = category.slug === "yachts";
  const isJets = category.slug === "private-jets";

  return (
    <main>
      <JsonLd data={collectionData({ path, ...pageText(locale, path), listings }, locale)} />
      <JsonLd
        data={breadcrumbData(
          [
            { name: "Home", path: "/" },
            { name: category.name, path },
          ],
          locale,
        )}
      />
      <Navbar t={t.home} locale={locale} />

      <PageHero
        title={hero.title}
        subtitle={hero.subtitle}
        backgroundImage={category.heroImage}
        className="h-[80vh] min-h-[500px]"
        search={{
          placeholder: category.searchPlaceholder,
          path: localePath(locale, allListingsPath(category)),
          pages: category.collections.map((collection) => ({
            name: collection.name,
            path: localePath(locale, collectionPath(category, collection)),
          })),
        }}
      />

      {category.slug === "cars" ? (
        <CarCategoryView category={category} listings={listings} />
      ) : isYachts ? (
        <YachtCategoryView category={category} t={t.category} listings={listings} />
      ) : isJets ? (
        <JetCategoryView category={category} t={t.category} listings={listings} />
      ) : (
        <RealEstateCategoryView category={category} listings={listings} />
      )}

      {!isYachts && !isJets && (
        <SectionWrapper bg="bg-bg-light">
          <Newsletter t={t.home} />
        </SectionWrapper>
      )}

      <Footer t={t.home} />
    </main>
  );
}
