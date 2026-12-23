import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/i18n/config";
import type { Pagination } from "@/types/api/shared";
import { buildMetadata } from "./seo";

type ListingsPageInfo = {
  locale: Locale;
  path: string;
  title: string;
  description: string;
  page: number;
  /** A search or filter of a visitor: open to them, but not a page for search engines. */
  filtered: boolean;
  /** Missing when the listings could not be loaded. */
  pagination?: Pagination;
};

/** The address of one page of a list; the first page is the plain address. */
export const pagedPath = (path: string, page: number) => (page > 1 ? `${path}?page=${page}` : path);

/** Each page of a list stands on its own; one without listings stays out of search results. */
export const listingsMetadata = ({
  locale,
  path,
  title,
  description,
  page,
  filtered,
  pagination,
}: ListingsPageInfo): Metadata => {
  if (pagination && page > Math.max(1, pagination.totalPages)) notFound();
  const suffix = page > 1 ? `, page ${page}` : "";
  return buildMetadata({
    locale,
    path: pagedPath(path, page),
    title: `${title}${suffix}`,
    description: page > 1 ? `Page ${page}. ${description}` : description,
    listed: !filtered && pagination?.total !== 0,
  });
};
