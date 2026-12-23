import ListingManager from "@/components/forms/ListingManager";
import { LISTING_FORM_DICTIONARIES } from "@/components/forms/listing/dictionaries";
import type { LocaleParams } from "@/i18n/config";
import { getDictionary } from "@/i18n/getDictionary";

export default async function Page({ params }: { params: Promise<LocaleParams> }) {
  const { locale } = await params;
  return <ListingManager dicts={await getDictionary(locale, LISTING_FORM_DICTIONARIES)} />;
}
