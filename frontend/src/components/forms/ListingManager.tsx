"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import CarListingForm from "./CarListingForm";
import YachtListingForm from "./YachtListingForm";
import RealEstateListingForm from "./RealEstateListingForm";
import JetListingForm from "./JetListingForm";
import HelicopterListingForm from "./HelicopterListingForm";
import {
  CarListingDict,
  HomeDict,
  YachtListingDict,
  RealEstateListingDict,
  JetListingDict,
  HelicopterListingDict,
} from "@/types/dictionary";

import { Locale } from "@/i18n/config";
import { CompanyService } from "@/services/company.service";
import { CompanyCategory } from "@/types/enums";

export type ListingFormOption = { id: string; name: string };

/** Listing forms by id (the value of each form's Asset Category field). */
export const LISTING_FORMS = {
  realEstate: { id: "1", name: "REAL ESTATE" },
  cars: { id: "2", name: "CARS" },
  yachts: { id: "3", name: "YACHTS" },
  jets: { id: "5", name: "JETS" },
  helicopters: { id: "6", name: "HELICOPTERS" },
} satisfies Record<string, ListingFormOption>;

/**
 * The forms a company can list with: its one category's form, so the Asset
 * Category field is fixed. Private Aviation has two (Jet first, the default).
 * Collectibles has no listing form yet.
 */
const FORMS_BY_CATEGORY: Partial<Record<CompanyCategory, ListingFormOption[]>> = {
  [CompanyCategory.REAL_ESTATE]: [LISTING_FORMS.realEstate],
  [CompanyCategory.CARS]: [LISTING_FORMS.cars],
  [CompanyCategory.YACHTS]: [LISTING_FORMS.yachts],
  [CompanyCategory.PRIVATE_AVIATION]: [LISTING_FORMS.jets, LISTING_FORMS.helicopters],
};

type ListingManagerProps = {
  carDict: CarListingDict;
  homeDict: HomeDict;

  locale: Locale;
  yachtDict: YachtListingDict;
  realEstateDict: RealEstateListingDict;
  jetDict: JetListingDict;
  helicopterDict: HelicopterListingDict;
};

export default function ListingManager({
  carDict,
  homeDict,
  locale,
  yachtDict,
  realEstateDict,
  jetDict,
  helicopterDict,
}: ListingManagerProps) {
  const router = useRouter();

  const [categoryId, setCategoryId] = useState("");

  const handleCategoryChange = (id: string) => {
    setCategoryId(id);
  };

  const [categories, setCategories] = useState<ListingFormOption[]>([]);
  const [isLoadingCategories, setIsLoadingCategories] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchCategories() {
      setIsLoadingCategories(true);
      setCategoriesError(null);

      try {
        const response = await CompanyService.getMyCompany();
        if (!response.success) {
          setCategoriesError(
            response.error || "Failed to load your company's categories.",
          );
          return;
        }

        const forms =
          FORMS_BY_CATEGORY[response.data?.category as CompanyCategory] ?? [];
        setCategories(forms);
        // Open the company's own form straight away.
        setCategoryId(forms[0]?.id ?? "");
        if (forms.length === 0) {
          setCategoriesError(
            "Listings for your company's category cannot be created here yet.",
          );
        }
      } catch (error) {
        setCategoriesError(
          error instanceof Error
            ? error.message
            : "Failed to load your company's categories.",
        );
      } finally {
        setIsLoadingCategories(false);
      }
    }
    fetchCategories();
  }, []);

  return (
    <div className="max-w-6xl mx-auto animate-slide-up pb-16">
      <div className="mb-12 flex items-center justify-between border-b border-gray-100 pb-8">
        <div>
          <button
            onClick={() => router.push("/dashboard")}
            className="text-[10px] uppercase tracking-widest text-gray-400 hover:text-luxury-black flex items-center mb-4 transition-colors"
          >
            <ArrowLeft size={12} className="mr-2" /> Back to Overview
          </button>
          <h2 className="text-3xl font-serif text-luxury-black">Listing</h2>
        </div>
        <div className="hidden md:block">
          <span className="text-[9px] uppercase tracking-widest text-gray-400 border border-gray-200 px-4 py-2 bg-white">
            Create Listing
          </span>
        </div>
      </div>

      {isLoadingCategories && (
        <div className="flex items-center justify-center py-24">
          <div className="w-8 h-8 border-4 border-luxury-gold border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {!isLoadingCategories && categoriesError && (
        <p className="mb-8 text-sm text-red-600 bg-red-50 border border-red-100 px-4 py-3">
          {categoriesError}
        </p>
      )}

      {!isLoadingCategories &&
        (categoryId === LISTING_FORMS.cars.id ? (
          <CarListingForm
            dict={carDict}
            locale={locale}
            categoryId={categoryId}
            onCategoryChange={handleCategoryChange}
            categories={categories}
          />
        ) : categoryId === LISTING_FORMS.yachts.id ? (
          <YachtListingForm
            dict={yachtDict}
            locale={locale}
            categoryId={categoryId}
            categories={categories}
            onCategoryChange={handleCategoryChange}
          />
        ) : categoryId === LISTING_FORMS.realEstate.id ? (
          <RealEstateListingForm
            dict={realEstateDict}
            locale={locale}
            categoryId={categoryId}
            categories={categories}
            onCategoryChange={handleCategoryChange}
          />
        ) : categoryId === LISTING_FORMS.jets.id ? (
          <JetListingForm
            dict={jetDict}
            locale={locale}
            categoryId={categoryId}
            categories={categories}
            onCategoryChange={handleCategoryChange}
          />
        ) : categoryId === LISTING_FORMS.helicopters.id ? (
          <HelicopterListingForm
            dict={helicopterDict}
            locale={locale}
            categoryId={categoryId}
            categories={categories}
            onCategoryChange={handleCategoryChange}
          />
        ) : null)}
    </div>
  );
}
