import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ListingsPage from "@/components/listing-view/ListingsPage";
import { CATEGORIES, categoryOf, categoryPath, collectionOf, collectionPath } from "@/data/categories";
import type { LocaleParams } from "@/i18n/config";
import { getLatestListings, getListingsPage, readListQuery } from "@/lib/categoryListings";
import { filtersToQuery, type PageQuery } from "@/lib/listingFilters";
import { listingsMetadata } from "@/lib/listingsMetadata";

type Props = {
  params: Promise<LocaleParams & { category: string; group: string }>;
  searchParams: Promise<PageQuery>;
};

export const dynamicParams = false;
export const generateStaticParams = () =>
  CATEGORIES.flatMap(({ slug, collections }) => collections.map((item) => ({ category: slug, group: item.slug })));

const findCollection = (categorySlug: string, group: string) => {
  const category = categoryOf(categorySlug);
  const collection = category && collectionOf(category, group);
  if (!category || !collection) notFound();
  return { category, collection, path: collectionPath(category, collection) };
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, category: slug, group } = await params;
  const { category, collection, path } = findCollection(slug, group);
  const { page, filters } = readListQuery(await searchParams, category);
  const { data } = await getListingsPage(slug, group, page, filters);
  const { title, description } = collection;
  const filtered = Boolean(filtersToQuery(filters));
  return listingsMetadata({ locale, path, page, filtered, pagination: data?.pagination, title, description });
}

/** The listings of one area, brand or type, e.g. /real-estate/palm-jumeirah. */
export default async function CollectionPage({ params, searchParams }: Props) {
  const { locale, category: slug, group } = await params;
  const { category, collection, path } = findCollection(slug, group);
  const { page, filters } = readListQuery(await searchParams, category);
  const result = await getListingsPage(slug, group, page, filters);
  // Nothing here right now: say so, and show what else the category has.
  const isEmpty = result.data?.pagination.total === 0;

  return (
    <ListingsPage
      locale={locale}
      category={category}
      collection={collection}
      page={page}
      filters={filters}
      result={result}
      info={{ path, title: collection.title, description: collection.description }}
      intro={collection.description}
      alternatives={isEmpty ? (await getLatestListings(slug)).data?.listings : undefined}
      steps={[
        { name: category.name, path: categoryPath(category) },
        { name: collection.name, path },
      ]}
    />
  );
}
