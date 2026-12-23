import { notFound, permanentRedirect } from "next/navigation";
import { type LocaleParams, localePath } from "@/i18n/config";
import { getPublicListing } from "@/lib/publicListing";

type Props = { params: Promise<LocaleParams & { id: string }> };

// Built on the first visit and kept a minute, so the answer is a real redirect or a real 404.
export const revalidate = 60;
export const generateStaticParams = () => [];

/** The old address of a listing: it moved for good to its readable one. */
export default async function OldListingPage({ params }: Props) {
  const { locale, id } = await params;
  const listing = await getPublicListing(id);
  if (!listing) notFound();
  permanentRedirect(localePath(locale, listing.path));
}
