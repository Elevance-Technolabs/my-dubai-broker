import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ListingsPage from "@/components/listing-view/ListingsPage";
import { allListingsPath, CATEGORIES, categoryOf, categoryPath } from "@/data/categories";
import type { LocaleParams } from "@/i18n/config";
import { getListingsPage, pageNumber } from "@/lib/categoryListings";
import { listingsMetadata } from "@/lib/listingsMetadata";
import { pageText } from "@/lib/seo";

type Props = {
  params: Promise<LocaleParams & { category: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
};

export const dynamicParams = false;
export const generateStaticParams = () => CATEGORIES.map(({ slug }) => ({ category: slug }));

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, category: slug } = await params;
  const category = categoryOf(slug);
  if (!category) notFound();
  const page = pageNumber((await searchParams).page);
  const path = allListingsPath(category);
  const { data } = await getListingsPage(slug, undefined, page);
  return listingsMetadata({ locale, path, page, pagination: data?.pagination, ...pageText(locale, path) });
}

/** Every listing of a category, a page at a time. */
export default async function AllListingsPage({ params, searchParams }: Props) {
  const { locale, category: slug } = await params;
  const category = categoryOf(slug);
  if (!category) notFound();
  const page = pageNumber((await searchParams).page);
  const path = allListingsPath(category);

  return (
    <ListingsPage
      locale={locale}
      category={category}
      page={page}
      result={await getListingsPage(slug, undefined, page)}
      info={{ path, ...pageText(locale, path) }}
      steps={[
        { name: category.name, path: categoryPath(category) },
        { name: "All listings", path },
      ]}
    />
  );
}
