import EditListingManager from "@/components/forms/EditListingManager";
import { LISTING_FORM_DICTIONARIES } from "@/components/forms/listing/dictionaries";
import type { LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";

export default async function EditListingPage({ params }: { params: Promise<LocaleParams & { id: string }> }) {
  const { locale, id } = await params;
  return <EditListingManager dicts={await getDictionary(locale, LISTING_FORM_DICTIONARIES)} listingId={id} />;
}
