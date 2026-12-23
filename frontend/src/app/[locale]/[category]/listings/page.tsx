import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ListingsPage from "@/components/listing-view/ListingsPage";
import { allListingsPath, CATEGORIES, categoryOf, categoryPath } from "@/data/categories";
import type { LocaleParams } from "@/i18n/config";
import { getLatestListings, getListingsPage, readListQuery } from "@/lib/categoryListings";
import { filtersToQuery, type PageQuery } from "@/lib/listingFilters";
import { listingsMetadata } from "@/lib/listingsMetadata";
import { pageText } from "@/lib/seo";

type Props = {
  params: Promise<LocaleParams & { category: string }>;
  searchParams: Promise<PageQuery>;
};

export const dynamicParams = false;
export const generateStaticParams = () => CATEGORIES.map(({ slug }) => ({ category: slug }));

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, category: slug } = await params;
  const category = categoryOf(slug);
  if (!category) notFound();
  const { page, filters } = readListQuery(await searchParams, category);
  const path = allListingsPath(category);
  const { data } = await getListingsPage(slug, undefined, page, filters);
  const filtered = Boolean(filtersToQuery(filters));
  return listingsMetadata({ locale, path, page, filtered, pagination: data?.pagination, ...pageText(locale, path) });
}

/** Every listing of a category, a page at a time. */
export default async function AllListingsPage({ params, searchParams }: Props) {
  const { locale, category: slug } = await params;
  const category = categoryOf(slug);
  if (!category) notFound();
  const { page, filters } = readListQuery(await searchParams, category);
  const path = allListingsPath(category);
  const result = await getListingsPage(slug, undefined, page, filters);
  const isEmpty = result.data?.pagination.total === 0;

  return (
    <ListingsPage
      locale={locale}
      category={category}
      page={page}
      filters={filters}
      result={result}
      alternatives={isEmpty ? (await getLatestListings(slug)).data?.listings : undefined}
      info={{ path, ...pageText(locale, path) }}
      steps={[
        { name: category.name, path: categoryPath(category) },
        { name: "All listings", path },
      ]}
    />
  );
}
