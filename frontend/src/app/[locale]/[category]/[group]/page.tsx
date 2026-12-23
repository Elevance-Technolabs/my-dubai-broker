import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ListingsPage from "@/components/listing-view/ListingsPage";
import { CATEGORIES, categoryOf, categoryPath, collectionOf, collectionPath } from "@/data/categories";
import type { LocaleParams } from "@/i18n/config";
import { getLatestListings, getListingsPage, pageNumber } from "@/lib/categoryListings";
import { listingsMetadata } from "@/lib/listingsMetadata";

type Props = {
  params: Promise<LocaleParams & { category: string; group: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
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
  const { collection, path } = findCollection(slug, group);
  const page = pageNumber((await searchParams).page);
  const { data } = await getListingsPage(slug, group, page);
  const { title, description } = collection;
  return listingsMetadata({ locale, path, page, pagination: data?.pagination, title, description });
}

/** The listings of one area, brand or type, e.g. /real-estate/palm-jumeirah. */
export default async function CollectionPage({ params, searchParams }: Props) {
  const { locale, category: slug, group } = await params;
  const { category, collection, path } = findCollection(slug, group);
  const page = pageNumber((await searchParams).page);
  const result = await getListingsPage(slug, group, page);
  // Nothing here right now: say so, and show what else the category has.
  const isEmpty = result.data?.pagination.total === 0;

  return (
    <ListingsPage
      locale={locale}
      category={category}
      page={page}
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
