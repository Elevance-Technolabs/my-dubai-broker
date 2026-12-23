"use client";

import CarListingForm from "@/components/forms/CarListingForm";
import HelicopterListingForm from "@/components/forms/HelicopterListingForm";
import JetListingForm from "@/components/forms/JetListingForm";
import RealEstateListingForm from "@/components/forms/RealEstateListingForm";
import YachtListingForm from "@/components/forms/YachtListingForm";
import type { EditableListing } from "@/lib/utils/editableListing";
import { CompanyCategory } from "@/types/enums";
import type { ListingFormDicts } from "./dictionaries";
import type { AssetCategoryProps } from "./ListingFields";

export type ListingFormId = EditableListing["form"];
export type ListingFormOption = { id: ListingFormId; name: string };

/** The choices in each form's Asset Category field. */
export const LISTING_FORMS: Record<ListingFormId, ListingFormOption> = {
  realEstate: { id: "realEstate", name: "REAL ESTATE" },
  cars: { id: "cars", name: "CARS" },
  yachts: { id: "yachts", name: "YACHTS" },
  jets: { id: "jets", name: "JETS" },
  helicopters: { id: "helicopters", name: "HELICOPTERS" },
};

/**
 * The forms a company can list with: its one category's form, so the Asset
 * Category field is fixed. Private Aviation has two (Jet first, the default).
 * Collectibles has no listing form yet.
 */
export const FORMS_BY_CATEGORY: Partial<Record<CompanyCategory, ListingFormOption[]>> = {
  [CompanyCategory.REAL_ESTATE]: [LISTING_FORMS.realEstate],
  [CompanyCategory.CARS]: [LISTING_FORMS.cars],
  [CompanyCategory.YACHTS]: [LISTING_FORMS.yachts],
  [CompanyCategory.PRIVATE_AVIATION]: [LISTING_FORMS.jets, LISTING_FORMS.helicopters],
};

type ListingFormSwitchProps = AssetCategoryProps & {
  form: ListingFormId;
  dicts: ListingFormDicts;
  /** The listing being edited; leave out to create one. */
  editing?: { listingId: string; listing: EditableListing };
};

/** Opens the listing form of a category, empty or with an existing listing. */
export function ListingFormSwitch({ form, dicts, editing, ...category }: ListingFormSwitchProps) {
  const listing = editing?.listing;
  const shared = { ...category, mode: editing ? "edit" : "create", listingId: editing?.listingId } as const;

  switch (form) {
    case "cars":
      return (
        <CarListingForm
          {...shared}
          dict={dicts.carListing}
          initialData={listing?.form === "cars" ? listing.values : undefined}
        />
      );
    case "yachts":
      return (
        <YachtListingForm
          {...shared}
          dict={dicts.yachtListing}
          initialData={listing?.form === "yachts" ? listing.values : undefined}
        />
      );
    case "jets":
      return (
        <JetListingForm
          {...shared}
          dict={dicts.jetListing}
          initialData={listing?.form === "jets" ? listing.values : undefined}
        />
      );
    case "helicopters":
      return (
        <HelicopterListingForm
          {...shared}
          dict={dicts.helicopterListing}
          initialData={listing?.form === "helicopters" ? listing.values : undefined}
        />
      );
    case "realEstate":
      return (
        <RealEstateListingForm
          {...shared}
          dict={dicts.realEstateListing}
          initialData={listing?.form === "realEstate" ? listing.values : undefined}
        />
      );
  }
}
